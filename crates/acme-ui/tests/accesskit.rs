//! Draws the GPUI design preview and interactive components off screen on the main thread,
//! activates AccessKit through a platform wrapper, feeds every `TreeUpdate` into
//! `accesskit_consumer::Tree`, and asserts roles, names, states, live regions, and keyboard flows.

#![forbid(unsafe_code)]

use std::cell::RefCell;
use std::collections::HashMap;
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::rc::Rc;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use accesskit_consumer::{Node, Tree, TreeChangeHandler};
use acme_ui::{
    Combobox, DatePicker, DesignPreview, Dialog, Direction, FileUpload, Menu, MenuItem, NaiveDate,
    Popover, PreviewOverlay, QueuedToast, SearchField, Select, SelectOption, Sidebar, SidebarItem,
    SidebarSection, Slider, Table, TableColumn, TableData, TableRow, TimePicker, ToastQueue,
    ToggleGroup, ToggleGroupOption, UploadFile, button, tokens,
};
use futures_channel::oneshot;
use gpui_kit::Result;
use gpui_kit::component::input::InputState;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    A11yCallbacks, Action, ActivityGuard, AnyView, AnyWindowHandle, App, AppContext as _,
    Application, ApplicationHandle, BackgroundExecutor, Bounds, Capslock, ClipboardItem, Context,
    CursorStyle, DispatchEventResult, Entity, ForegroundExecutor, GpuSpecs, IntoElement,
    KeyDownEvent, KeyUpEvent, Keymap, Keystroke, Menu as PlatformMenu,
    MenuItem as PlatformMenuItem, Modifiers, MouseButton, MouseDownEvent, MouseMoveEvent,
    MouseUpEvent, ParentElement as _, PathPromptOptions, Pixels, Platform, PlatformAtlas,
    PlatformDisplay, PlatformHeadlessRenderer, PlatformInput, PlatformInputHandler,
    PlatformKeyboardLayout, PlatformKeyboardMapper, PlatformTextSystem, PlatformWindow, Point,
    PromptButton, PromptLevel, QuitMode, Render, RequestFrameOptions, Scene, SharedString, Size,
    Styled as _, Task, TestDispatcher, ThermalState, Window, WindowAppearance,
    WindowBackgroundAppearance, WindowBounds, WindowControlArea, WindowOptions, WindowParams,
    WindowVisibility, accesskit, div, point, px, size,
};
use gpui_kit::{InteractiveElement as _, StatefulInteractiveElement as _};
use raw_window_handle::{
    DisplayHandle, HandleError, HasDisplayHandle, HasWindowHandle, WindowHandle,
};

#[path = "accesskit/ai.rs"]
mod ai;
#[path = "accesskit/charts.rs"]
mod charts;
#[path = "accesskit/choices.rs"]
mod choices;
#[path = "accesskit/feedback.rs"]
mod feedback;
#[path = "accesskit/fields.rs"]
mod fields;
#[path = "accesskit/layout.rs"]
mod layout;
#[path = "accesskit/submenus.rs"]
mod submenus;
#[path = "accesskit/table.rs"]
mod table;
#[path = "accesskit/value_options.rs"]
mod value_options;

const WIDTH: f32 = 960.0;
const HEIGHT: f32 = 820.0;
const FRAME: Duration = Duration::from_millis(128);
const FRAMES: usize = 6;

type CapturedUpdates = Arc<Mutex<HashMap<AnyWindowHandle, Vec<accesskit::TreeUpdate>>>>;
type CapturedCallbacks = Arc<Mutex<HashMap<AnyWindowHandle, A11yCallbacks>>>;
/// What the platform types into: the focused field of each window, as an input method has it.
type CapturedInputs = Rc<RefCell<HashMap<AnyWindowHandle, PlatformInputHandler>>>;
/// What draws the pictures of windows that draw nothing themselves.
type Renderer = Rc<RefCell<Box<dyn PlatformHeadlessRenderer>>>;

/// The platform to wrap. On Linux it is GPUI's headless one, so that the check needs no display
/// server: its windows lay out and take input as any other, and draw nothing, so GPUI's headless
/// renderer draws their pictures. Any Vulkan driver will do for it, Mesa's software one too.
fn host() -> (Rc<dyn Platform>, Option<Renderer>) {
    let headless = cfg!(target_os = "linux");
    let renderer = headless.then(|| {
        let renderer = gpui_kit::platform::current_headless_renderer()
            .expect("a Vulkan driver draws the pictures: install mesa-vulkan-drivers")
            .expect("GPUI has a headless renderer on Linux");
        Rc::new(RefCell::new(renderer))
    });
    (gpui_kit::platform::current_platform(headless), renderer)
}

/// What a file dialog answers when it is closed without a choice: none opens in a test.
fn canceled<T>() -> oneshot::Receiver<Result<Option<T>>> {
    let (answer, answered) = oneshot::channel();
    let _ = answer.send(Ok(None));
    answered
}

/// Wraps the host platform so every opened window activates AccessKit immediately and records
/// each `TreeUpdate` emitted by GPUI's draw pass. What GPUI runs, it runs on the test's clock, and
/// what would reach out of the test (the clipboard, a file dialog, a link, the keychain, the menu bar)
/// stays here.
struct A11yCapturePlatform {
    inner: Rc<dyn Platform>,
    dispatcher: TestDispatcher,
    clipboard: RefCell<Option<ClipboardItem>>,
    /// The addresses the system was asked to open.
    opened: Rc<RefCell<Vec<String>>>,
    renderer: Option<Renderer>,
    updates: CapturedUpdates,
    callbacks: CapturedCallbacks,
    inputs: CapturedInputs,
}

impl A11yCapturePlatform {
    fn new((inner, renderer): (Rc<dyn Platform>, Option<Renderer>)) -> Self {
        Self {
            inner,
            dispatcher: TestDispatcher::new(0),
            clipboard: RefCell::default(),
            opened: Rc::default(),
            renderer,
            updates: CapturedUpdates::default(),
            callbacks: CapturedCallbacks::default(),
            inputs: CapturedInputs::default(),
        }
    }
}

struct A11yCaptureWindow {
    handle: AnyWindowHandle,
    inner: Box<dyn PlatformWindow>,
    renderer: Option<Renderer>,
    updates: CapturedUpdates,
    callbacks: CapturedCallbacks,
    inputs: CapturedInputs,
}

impl HasWindowHandle for A11yCaptureWindow {
    fn window_handle(&self) -> std::result::Result<WindowHandle<'_>, HandleError> {
        self.inner.window_handle()
    }
}

impl HasDisplayHandle for A11yCaptureWindow {
    fn display_handle(&self) -> std::result::Result<DisplayHandle<'_>, HandleError> {
        self.inner.display_handle()
    }
}

impl PlatformWindow for A11yCaptureWindow {
    fn bounds(&self) -> Bounds<Pixels> {
        self.inner.bounds()
    }

    fn is_maximized(&self) -> bool {
        self.inner.is_maximized()
    }

    fn window_bounds(&self) -> WindowBounds {
        self.inner.window_bounds()
    }

    fn content_size(&self) -> Size<Pixels> {
        self.inner.content_size()
    }

    fn resize(&mut self, size: Size<Pixels>) {
        self.inner.resize(size);
    }

    fn scale_factor(&self) -> f32 {
        self.inner.scale_factor()
    }

    fn appearance(&self) -> WindowAppearance {
        self.inner.appearance()
    }

    fn display(&self) -> Option<Rc<dyn PlatformDisplay>> {
        self.inner.display()
    }

    fn mouse_position(&self) -> Point<Pixels> {
        self.inner.mouse_position()
    }

    fn modifiers(&self) -> Modifiers {
        self.inner.modifiers()
    }

    fn capslock(&self) -> Capslock {
        self.inner.capslock()
    }

    fn set_input_handler(&mut self, input_handler: PlatformInputHandler) {
        self.inputs.borrow_mut().insert(self.handle, input_handler);
    }

    fn take_input_handler(&mut self) -> Option<PlatformInputHandler> {
        self.inputs.borrow_mut().remove(&self.handle)
    }

    fn prompt(
        &self,
        level: PromptLevel,
        msg: &str,
        detail: Option<&str>,
        answers: &[PromptButton],
    ) -> Option<oneshot::Receiver<usize>> {
        self.inner.prompt(level, msg, detail, answers)
    }

    fn activate(&self) {
        self.inner.activate();
    }

    /// An off-screen window is never the active one, and GPUI tells an inactive window nothing
    /// of where its focus goes. The components that open and close with the focus are tested
    /// as they are in a window in use.
    fn is_active(&self) -> bool {
        true
    }

    fn visibility(&self) -> WindowVisibility {
        self.inner.visibility()
    }

    fn is_hovered(&self) -> bool {
        self.inner.is_hovered()
    }

    fn background_appearance(&self) -> WindowBackgroundAppearance {
        self.inner.background_appearance()
    }

    fn set_title(&mut self, title: &str) {
        self.inner.set_title(title);
    }

    fn set_background_appearance(&self, background_appearance: WindowBackgroundAppearance) {
        self.inner.set_background_appearance(background_appearance);
    }

    fn minimize(&self) {
        self.inner.minimize();
    }

    fn zoom(&self) {
        self.inner.zoom();
    }

    fn toggle_fullscreen(&self) {
        self.inner.toggle_fullscreen();
    }

    fn is_fullscreen(&self) -> bool {
        self.inner.is_fullscreen()
    }

    fn on_request_frame(&self, callback: Box<dyn FnMut(RequestFrameOptions)>) {
        self.inner.on_request_frame(callback);
    }

    fn on_input(&self, callback: Box<dyn FnMut(PlatformInput) -> DispatchEventResult>) {
        self.inner.on_input(callback);
    }

    fn on_active_status_change(&self, callback: Box<dyn FnMut(bool)>) {
        self.inner.on_active_status_change(callback);
    }

    fn on_visibility_change(&self, callback: Box<dyn FnMut(WindowVisibility)>) {
        self.inner.on_visibility_change(callback);
    }

    fn on_hover_status_change(&self, callback: Box<dyn FnMut(bool)>) {
        self.inner.on_hover_status_change(callback);
    }

    fn on_resize(&self, callback: Box<dyn FnMut(Size<Pixels>, f32)>) {
        self.inner.on_resize(callback);
    }

    fn on_moved(&self, callback: Box<dyn FnMut()>) {
        self.inner.on_moved(callback);
    }

    fn on_display_changed(&self, callback: Box<dyn FnMut()>) {
        self.inner.on_display_changed(callback);
    }

    fn on_should_close(&self, callback: Box<dyn FnMut() -> bool>) {
        self.inner.on_should_close(callback);
    }

    fn on_hit_test_window_control(&self, callback: Box<dyn FnMut() -> Option<WindowControlArea>>) {
        self.inner.on_hit_test_window_control(callback);
    }

    fn on_close(&self, callback: Box<dyn FnOnce()>) {
        self.inner.on_close(callback);
    }

    fn on_appearance_changed(&self, callback: Box<dyn FnMut()>) {
        self.inner.on_appearance_changed(callback);
    }

    fn draw(&self, scene: &Scene) {
        self.inner.draw(scene);
    }

    fn render_to_image(&self, scene: &Scene) -> Result<image::RgbaImage> {
        let Some(renderer) = &self.renderer else {
            return self.inner.render_to_image(scene);
        };
        let size = self.content_size().to_device_pixels(self.scale_factor());
        renderer.borrow_mut().render_scene_to_image(scene, size)
    }

    fn sprite_atlas(&self) -> Arc<dyn PlatformAtlas> {
        self.renderer.as_ref().map_or_else(
            || self.inner.sprite_atlas(),
            |renderer| renderer.borrow().sprite_atlas(),
        )
    }

    fn is_subpixel_rendering_supported(&self) -> bool {
        self.inner.is_subpixel_rendering_supported()
    }

    fn get_title(&self) -> String {
        self.inner.get_title()
    }

    fn gpu_specs(&self) -> Option<GpuSpecs> {
        self.inner.gpu_specs()
    }

    fn update_ime_position(&self, bounds: Bounds<Pixels>) {
        self.inner.update_ime_position(bounds);
    }

    fn a11y_init(&self, callbacks: A11yCallbacks) {
        // Flip GPUI's accessibility flag on immediately, as an attached screen reader does.
        if let Some(initial) = (callbacks.activation)() {
            self.updates
                .lock()
                .expect("capture lock")
                .entry(self.handle)
                .or_default()
                .push(initial);
        }
        self.callbacks
            .lock()
            .expect("callbacks lock")
            .insert(self.handle, callbacks);
    }

    fn a11y_tree_update(&self, tree_update: accesskit::TreeUpdate) {
        self.updates
            .lock()
            .expect("capture lock")
            .entry(self.handle)
            .or_default()
            .push(tree_update);
    }
}

impl Platform for A11yCapturePlatform {
    fn platform_info(&self) -> gpui_kit::PlatformInfo {
        self.inner.platform_info()
    }

    fn background_executor(&self) -> BackgroundExecutor {
        BackgroundExecutor::new(Arc::new(self.dispatcher.clone()))
    }

    fn foreground_executor(&self) -> ForegroundExecutor {
        ForegroundExecutor::new(Arc::new(self.dispatcher.clone()))
    }

    fn text_system(&self) -> Arc<dyn PlatformTextSystem> {
        self.inner.text_system()
    }

    fn run(&self, on_finish_launching: Box<dyn 'static + FnOnce()>) {
        on_finish_launching();
    }

    fn quit(&self) {}

    fn restart(&self, _binary_path: Option<PathBuf>, _arguments: Vec<OsString>) {}

    fn activate(&self, _ignoring_other_apps: bool) {}

    fn hide(&self) {}

    fn hide_other_apps(&self) {}

    fn unhide_other_apps(&self) {}

    fn displays(&self) -> Vec<Rc<dyn PlatformDisplay>> {
        self.inner.displays()
    }

    fn primary_display(&self) -> Option<Rc<dyn PlatformDisplay>> {
        self.inner.primary_display()
    }

    fn on_displays_changed(&self, callback: Box<dyn FnMut()>) {
        self.inner.on_displays_changed(callback);
    }

    fn active_window(&self) -> Option<AnyWindowHandle> {
        self.inner.active_window()
    }

    fn open_window(
        &self,
        handle: AnyWindowHandle,
        options: WindowParams,
    ) -> Result<Box<dyn PlatformWindow>> {
        let inner = self.inner.open_window(handle, options)?;
        Ok(Box::new(A11yCaptureWindow {
            handle,
            inner,
            renderer: self.renderer.clone(),
            updates: Arc::clone(&self.updates),
            callbacks: Arc::clone(&self.callbacks),
            inputs: Rc::clone(&self.inputs),
        }))
    }

    fn window_appearance(&self) -> WindowAppearance {
        self.inner.window_appearance()
    }

    fn open_url(&self, url: &str) {
        self.opened.borrow_mut().push(url.to_owned());
    }

    fn on_open_urls(&self, _callback: Box<dyn FnMut(Vec<String>)>) {}

    fn register_url_scheme(&self, _url: &str) -> Task<Result<()>> {
        Task::ready(Ok(()))
    }

    fn prompt_for_paths(
        &self,
        _options: PathPromptOptions,
    ) -> oneshot::Receiver<Result<Option<Vec<PathBuf>>>> {
        canceled()
    }

    fn prompt_for_new_path(
        &self,
        _directory: &Path,
        _suggested_name: Option<&str>,
    ) -> oneshot::Receiver<Result<Option<PathBuf>>> {
        canceled()
    }

    fn can_select_mixed_files_and_dirs(&self) -> bool {
        self.inner.can_select_mixed_files_and_dirs()
    }

    fn reveal_path(&self, _path: &Path) {}

    fn open_with_system(&self, _path: &Path) {}

    fn on_quit(&self, _callback: Box<dyn FnMut() -> bool>) {}

    fn on_reopen(&self, _callback: Box<dyn FnMut()>) {}

    fn on_system_sleep(&self, _callback: Box<dyn FnMut()>) {}

    fn on_system_wake(&self, _callback: Box<dyn FnMut()>) {}

    fn set_menus(&self, _menus: Vec<PlatformMenu>, _keymap: &Keymap) {}

    fn set_dock_menu(&self, _menu: Vec<PlatformMenuItem>, _keymap: &Keymap) {}

    fn on_app_menu_action(&self, _callback: Box<dyn FnMut(&dyn Action)>) {}

    fn on_will_open_app_menu(&self, _callback: Box<dyn FnMut()>) {}

    fn on_validate_app_menu_command(&self, _callback: Box<dyn FnMut(&dyn Action) -> bool>) {}

    fn thermal_state(&self) -> ThermalState {
        self.inner.thermal_state()
    }

    fn on_thermal_state_change(&self, callback: Box<dyn FnMut()>) {
        self.inner.on_thermal_state_change(callback);
    }

    fn prevent_idle_sleep(&self, reason: &str) -> Task<Result<ActivityGuard>> {
        self.inner.prevent_idle_sleep(reason)
    }

    fn app_path(&self) -> Result<PathBuf> {
        self.inner.app_path()
    }

    fn path_for_auxiliary_executable(&self, name: &str) -> Result<PathBuf> {
        self.inner.path_for_auxiliary_executable(name)
    }

    fn set_cursor_style(&self, style: CursorStyle) {
        self.inner.set_cursor_style(style);
    }

    fn hide_cursor_until_mouse_moves(&self) {
        self.inner.hide_cursor_until_mouse_moves();
    }

    fn is_cursor_visible(&self) -> bool {
        self.inner.is_cursor_visible()
    }

    fn should_auto_hide_scrollbars(&self) -> bool {
        self.inner.should_auto_hide_scrollbars()
    }

    fn read_from_clipboard(&self) -> Option<ClipboardItem> {
        self.clipboard.borrow().clone()
    }

    fn write_to_clipboard(&self, item: ClipboardItem) {
        *self.clipboard.borrow_mut() = Some(item);
    }

    #[cfg(target_os = "macos")]
    fn read_from_find_pasteboard(&self) -> Option<ClipboardItem> {
        None
    }

    #[cfg(target_os = "macos")]
    fn write_to_find_pasteboard(&self, _item: ClipboardItem) {}

    #[cfg(target_os = "linux")]
    fn read_from_primary(&self) -> Option<ClipboardItem> {
        None
    }

    #[cfg(target_os = "linux")]
    fn write_to_primary(&self, _item: ClipboardItem) {}

    fn write_credentials(&self, _url: &str, _username: &str, _password: &[u8]) -> Task<Result<()>> {
        Task::ready(Ok(()))
    }

    fn read_credentials(&self, _url: &str) -> Task<Result<Option<(String, Vec<u8>)>>> {
        Task::ready(Ok(None))
    }

    fn delete_credentials(&self, _url: &str) -> Task<Result<()>> {
        Task::ready(Ok(()))
    }

    fn keyboard_layout(&self) -> Box<dyn PlatformKeyboardLayout> {
        self.inner.keyboard_layout()
    }

    fn keyboard_mapper(&self) -> Rc<dyn PlatformKeyboardMapper> {
        self.inner.keyboard_mapper()
    }

    fn on_keyboard_layout_change(&self, callback: Box<dyn FnMut()>) {
        self.inner.on_keyboard_layout_change(callback);
    }
}

struct NoopChanges;

impl TreeChangeHandler for NoopChanges {
    fn node_added(&mut self, _node: &Node<'_>) {}
    fn node_updated(&mut self, _old_node: &Node<'_>, _new_node: &Node<'_>) {}
    fn focus_moved(&mut self, _old_node: Option<&Node<'_>>, _new_node: Option<&Node<'_>>) {}
    fn node_removed(&mut self, _node: &Node<'_>) {}
}

/// The app under test, on a clock that only the test moves. GPUI's own context for a wrapped
/// platform, `VisualTestAppContext`, is there on macOS alone.
struct TestApp {
    app: ApplicationHandle,
    dispatcher: TestDispatcher,
}

impl TestApp {
    fn new(platform: A11yCapturePlatform) -> Self {
        let dispatcher = platform.dispatcher.clone();
        let app = Application::with_platform(Rc::new(platform))
            .with_assets(layout::Pictures)
            // The checks close one window before they open the next.
            .with_quit_mode(QuitMode::Explicit)
            .run_embedded(|_| {});
        Self { app, dispatcher }
    }

    fn update<R>(&mut self, change: impl FnOnce(&mut App) -> R) -> R {
        self.app.update(change)
    }

    fn read<R>(&self, read: impl FnOnce(&App) -> R) -> R {
        self.app.update(|cx| read(cx))
    }

    fn update_window<R>(
        &mut self,
        window: AnyWindowHandle,
        change: impl FnOnce(AnyView, &mut Window, &mut App) -> R,
    ) -> Result<R> {
        self.app.update(|cx| cx.update_window(window, change))
    }

    fn capture_screenshot(&mut self, window: AnyWindowHandle) -> Result<image::RgbaImage> {
        self.update_window(window, |_, window, _| window.render_to_image())?
    }

    /// Types a text a key at a time.
    fn simulate_input(&mut self, window: AnyWindowHandle, text: &str) {
        for character in text.chars() {
            let key = character.to_string();
            let keystroke = Keystroke {
                modifiers: Modifiers::default(),
                key: key.clone(),
                key_char: Some(key),
            };
            self.update_window(window, |_, window, cx| {
                window.dispatch_keystroke(keystroke, cx);
            })
            .expect("window is open");
        }
        self.run_until_parked();
    }

    fn run_until_parked(&self) {
        self.dispatcher.run_until_parked();
    }

    fn advance_clock(&self, duration: Duration) {
        self.dispatcher.advance_clock(duration);
    }
}

struct Harness {
    cx: TestApp,
    /// The addresses the system was asked to open.
    opened: Rc<RefCell<Vec<String>>>,
    updates: CapturedUpdates,
    callbacks: CapturedCallbacks,
    inputs: CapturedInputs,
}

impl Harness {
    fn new() -> Self {
        let platform = A11yCapturePlatform::new(host());
        let (updates, callbacks, inputs) = (
            Arc::clone(&platform.updates),
            Arc::clone(&platform.callbacks),
            Rc::clone(&platform.inputs),
        );
        let opened = Rc::clone(&platform.opened);
        let mut cx = TestApp::new(platform);
        cx.update(|cx| {
            acme_ui::init(cx);
            acme_ui::set_direction(Direction::Ltr, cx);
            // What the system of the machine would decide otherwise.
            acme_ui::set_contrast(tokens::Contrast::Standard, cx);
            acme_ui::set_mode(tokens::Mode::Light, cx);
            acme_ui::set_motion(tokens::MotionPreference::Standard, cx);
            cx.set_reduce_motion(true);
        });
        Self {
            cx,
            opened,
            updates,
            callbacks,
            inputs,
        }
    }

    fn open<V: Render>(
        &mut self,
        build: impl FnOnce(&mut Window, &mut App) -> Entity<V>,
    ) -> (AnyWindowHandle, Entity<V>) {
        let options = WindowOptions {
            window_bounds: Some(WindowBounds::Windowed(Bounds {
                origin: point(px(-10_000.0), px(-10_000.0)),
                size: size(px(WIDTH), px(HEIGHT)),
            })),
            focus: false,
            show: true,
            ..Default::default()
        };
        self.cx.update(|cx| {
            gpui_kit::open_window(options, cx, build).expect("off-screen test window opens")
        })
    }

    fn settle(&mut self, window: AnyWindowHandle, frames: usize) {
        for _ in 0..frames {
            self.cx
                .update_window(window, |_, window, cx| {
                    window.refresh();
                    window.draw(cx).clear(cx);
                })
                .expect("window is open");
            self.cx.advance_clock(FRAME);
            self.cx.run_until_parked();
        }
    }

    fn dispatch_a11y_action(
        &mut self,
        window: AnyWindowHandle,
        action: accesskit::Action,
        target_node: accesskit::NodeId,
    ) {
        {
            let callbacks = self.callbacks.lock().expect("callbacks lock");
            let entry = callbacks
                .get(&window)
                .expect("window registered a11y callbacks");
            (entry.action)(accesskit::ActionRequest {
                action,
                target_tree: accesskit::TreeId::ROOT,
                target_node,
                data: None,
            });
        }
        self.cx.run_until_parked();
        self.settle(window, 2);
    }

    fn dispatch_key(&mut self, window: AnyWindowHandle, keystroke: &'static str) {
        let parsed = Keystroke::parse(keystroke).expect("valid test keystroke");
        self.cx
            .update_window(window, |_, window, cx| {
                let _ = window.dispatch_event(
                    PlatformInput::KeyDown(KeyDownEvent {
                        keystroke: parsed,
                        is_held: false,
                        prefer_character_input: false,
                    }),
                    cx,
                );
            })
            .expect("window is open");
        self.settle(window, 2);
    }

    fn dispatch_key_press(&mut self, window: AnyWindowHandle, keystroke: &'static str) {
        let parsed = Keystroke::parse(keystroke).expect("valid test keystroke");
        self.cx
            .update_window(window, |_, window, cx| {
                let _ = window.dispatch_event(
                    PlatformInput::KeyDown(KeyDownEvent {
                        keystroke: parsed.clone(),
                        is_held: false,
                        prefer_character_input: false,
                    }),
                    cx,
                );
                let _ = window
                    .dispatch_event(PlatformInput::KeyUp(KeyUpEvent { keystroke: parsed }), cx);
            })
            .expect("window is open");
        self.settle(window, 2);
    }

    /// Does what the platform does with the focused field, for text or an input method.
    fn with_input<R>(
        &mut self,
        window: AnyWindowHandle,
        act: impl FnOnce(&mut PlatformInputHandler) -> R,
    ) -> R {
        let mut field = self
            .inputs
            .borrow_mut()
            .remove(&window)
            .expect("a field has the focus");
        let done = act(&mut field);
        self.inputs.borrow_mut().entry(window).or_insert(field);
        self.cx.run_until_parked();
        self.settle(window, 1);
        done
    }

    fn dispatch_input(&mut self, window: AnyWindowHandle, input: PlatformInput) {
        self.cx
            .update_window(window, |_, window, cx| {
                let _ = window.dispatch_event(input, cx);
            })
            .expect("window is open");
        self.settle(window, 1);
    }

    /// Moves the pointer, with the left button held when `pressed`.
    fn mouse_move(&mut self, window: AnyWindowHandle, position: Point<Pixels>, pressed: bool) {
        self.dispatch_input(
            window,
            PlatformInput::MouseMove(MouseMoveEvent {
                position,
                pressed_button: pressed.then_some(MouseButton::Left),
                modifiers: Modifiers::default(),
            }),
        );
    }

    fn mouse_down(&mut self, window: AnyWindowHandle, position: Point<Pixels>) {
        self.mouse_move(window, position, false);
        self.mouse_button(window, position, 1, true);
    }

    fn mouse_up(&mut self, window: AnyWindowHandle, position: Point<Pixels>) {
        self.mouse_button(window, position, 1, false);
    }

    /// A click, or with a `count` of two the second click of a double click.
    fn click(&mut self, window: AnyWindowHandle, position: Point<Pixels>, count: usize) {
        self.mouse_move(window, position, false);
        self.mouse_button(window, position, count, true);
        self.mouse_button(window, position, count, false);
    }

    fn mouse_button(
        &mut self,
        window: AnyWindowHandle,
        position: Point<Pixels>,
        click_count: usize,
        down: bool,
    ) {
        let input = if down {
            PlatformInput::MouseDown(MouseDownEvent {
                button: MouseButton::Left,
                position,
                modifiers: Modifiers::default(),
                click_count,
                first_mouse: false,
            })
        } else {
            PlatformInput::MouseUp(MouseUpEvent {
                button: MouseButton::Left,
                position,
                modifiers: Modifiers::default(),
                click_count,
            })
        };
        self.dispatch_input(window, input);
    }

    fn tree(&self, window: AnyWindowHandle) -> Tree {
        let updates = self
            .updates
            .lock()
            .expect("capture lock")
            .get(&window)
            .cloned()
            .expect("AccessKit received at least one TreeUpdate");
        let mut iter = updates.into_iter();
        let first = iter.next().expect("initial TreeUpdate");
        let mut tree = Tree::new(first, true);
        for update in iter {
            tree.update_and_process_changes(update, &mut NoopChanges);
        }
        tree
    }

    fn close(&mut self, window: AnyWindowHandle) {
        self.cx
            .update_window(window, |_, window, _| window.remove_window())
            .expect("window is open");
        self.cx.run_until_parked();
        self.updates.lock().expect("capture lock").remove(&window);
    }
}

fn collect_nodes<'a>(node: Node<'a>, out: &mut Vec<Node<'a>>) {
    out.push(node);
    for child in node.children() {
        collect_nodes(child, out);
    }
}

fn all_nodes(tree: &Tree) -> Vec<Node<'_>> {
    let mut nodes = Vec::new();
    collect_nodes(tree.state().root(), &mut nodes);
    nodes
}

const fn is_interactive_role(role: accesskit::Role) -> bool {
    matches!(
        role,
        accesskit::Role::Button
            | accesskit::Role::CheckBox
            | accesskit::Role::Switch
            | accesskit::Role::RadioButton
            | accesskit::Role::Tab
            | accesskit::Role::ComboBox
            | accesskit::Role::TextInput
            | accesskit::Role::PasswordInput
            | accesskit::Role::MultilineTextInput
            | accesskit::Role::SearchInput
            | accesskit::Role::Slider
            | accesskit::Role::Link
            | accesskit::Role::MenuItem
            | accesskit::Role::ListBoxOption
            | accesskit::Role::GridCell
    )
}

fn check_full_preview(harness: &mut Harness) {
    let (window, _) =
        harness.open(|window, cx| cx.new(|cx| DesignPreview::scripted(0.0, None, window, cx)));
    harness.settle(window, FRAMES);
    let tree = harness.tree(window);
    let nodes = all_nodes(&tree);
    assert!(
        nodes.len() > 100,
        "expected rich AccessKit tree for DesignPreview, found {} nodes",
        nodes.len()
    );

    // 1. Every interactive element must carry a non-empty accessible name.
    let unnamed: Vec<String> = nodes
        .iter()
        .filter(|node| is_interactive_role(node.role()))
        .filter(|node| node.label().is_none_or(|label| label.trim().is_empty()))
        .map(|node| format!("{:?} ({:?})", node.role(), node.id()))
        .collect();
    assert!(
        unnamed.is_empty(),
        "interactive nodes without accessible names: {unnamed:?}"
    );

    // 2. Headings expose page title (level 1) and section titles (level 2).
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Heading
            && n.label().as_deref() == Some("Acme design system")
            && n.data().level() == Some(1)),
        "DesignPreview title heading missing"
    );
    for section in [
        "Buttons",
        "Text fields",
        "Selection",
        "List",
        "Menu",
        "Dialog",
        "Toast",
        "Navigation",
        "Sidebar",
        "ToggleGroup",
        "FileUpload",
        "ProgressRing",
    ] {
        assert!(
            nodes.iter().any(|n| n.role() == accesskit::Role::Heading
                && n.label().as_deref() == Some(section)
                && n.data().level() == Some(2)),
            "missing level-2 section heading {section:?}"
        );
    }

    // 3. Tables expose headers (sortable + non-sortable), sort order, data cells, and empty state.
    let files_table = nodes
        .iter()
        .find(|n| n.role() == accesskit::Role::Table && n.label().as_deref() == Some("Files"))
        .expect("Files table present");
    assert_eq!(files_table.data().row_count(), Some(5));
    assert_eq!(files_table.data().column_count(), Some(4));
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::ColumnHeader
                && n.label().as_deref() == Some("Modified")
                && n.data().sort_direction() == Some(accesskit::SortDirection::Descending)),
        "Modified column header should announce descending sort"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::ColumnHeader
                && n.label().as_deref() == Some("Owner")
                && n.value().as_deref() == Some("Owner")),
        "Non-sortable Owner column header should expose label and value"
    );
    for cell_text in [
        "Project brief.pdf",
        "Ada Lovelace",
        "2.4 MB",
        "Mar 10, 2026",
    ] {
        assert!(
            nodes.iter().any(|n| n.role() == accesskit::Role::Cell
                && n.label().as_deref() == Some(cell_text)
                && n.value().as_deref() == Some(cell_text)),
            "Table data cell {cell_text:?} missing from AccessKit tree"
        );
    }
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Cell
            && n.label().as_deref() == Some("Nothing has been shared with you yet.")
            && n.data().column_span() == Some(4)),
        "Empty table cell missing label or column_span"
    );

    // 4. Composite roles, pressable cards, disabled, invalid, busy, and current-page semantics.
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::SearchInput),
        "SearchField must expose Role::SearchInput"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::ComboBox
            && n.data().has_popup() == Some(accesskit::HasPopup::Listbox)),
        "Select must expose Role::ComboBox with HasPopup::Listbox"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Button
            && n.data().has_popup() == Some(accesskit::HasPopup::Dialog)),
        "DatePicker must expose Role::Button with HasPopup::Dialog"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Button
            && n.label()
                .is_some_and(|label| label.contains("Monthly") && label.contains("Pay as you go"))),
        "Pressable Card must collect its text into its Button accessible label"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::Button && n.is_busy()),
        "Loading Button must report busy"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::Button && n.is_disabled()),
        "Disabled Button must report disabled"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.data().invalid() == Some(accesskit::Invalid::True)),
        "Invalid fields must set AccessKit invalid state"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Button
            && n.label().as_deref() == Some("Account")),
        "Clickable ListRow must expose Role::Button"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::ListItem
            && n.label().as_deref() == Some("Ada Lovelace")
            && n.description().as_deref() == Some("ada@example.com")),
        "Static ListRow must expose Role::ListItem with description"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Button
            && n.data().aria_current() == Some(accesskit::AriaCurrent::Page)),
        "Sidebar and Pagination current items must expose AriaCurrent::Page"
    );
    // Collapsed sidebar items must not duplicate their label as description ("Inbox, Inbox").
    assert!(
        !nodes.iter().any(|n| n.role() == accesskit::Role::Button
            && n.label().is_some()
            && n.label() == n.description()),
        "Collapsed sidebar item duplicated label into description"
    );

    // 5. CheckboxGroup, NumberField, PinInput, and Steps AccessKit semantics.
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Group
            && n.label().as_deref() == Some("Updates")
            && n.description().as_deref() == Some("Choose your channels.")),
        "CheckboxGroup must expose Role::Group with label and description"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Group
            && n.label().as_deref() == Some("Required choices")
            && n.description().as_deref() == Some("Choose at least one channel.")
            && n.data().invalid() == Some(accesskit::Invalid::True)),
        "Errored CheckboxGroup must expose invalid state and error description"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Alert
            && n.live() == accesskit::Live::Assertive
            && n.label().as_deref() == Some("Choose at least one channel.")
            && n.value().as_deref() == Some("Choose at least one channel.")),
        "CheckboxGroup error must be an assertive Alert live region"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Group
            && n.label().as_deref() == Some("Managed choices")
            && n.is_disabled()),
        "Disabled CheckboxGroup must expose disabled state"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::CheckBox
            && n.label().as_deref() == Some("Email")
            && n.description().as_deref() == Some("Weekly summary")),
        "CheckboxGroup option must expose option description on its CheckBox"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::TextInput
                && n.label().as_deref() == Some("Quantity")),
        "NumberField must expose named TextInput"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::TextInput
            && n.label().as_deref() == Some("Adjustment")),
        "Errored NumberField must expose named TextInput"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Alert
            && n.live() == accesskit::Live::Assertive
            && n.label().as_deref() == Some("Review this adjustment.")
            && n.value().as_deref() == Some("Review this adjustment.")),
        "NumberField error must be an assertive Alert live region"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::TextInput
            && n.label().as_deref() == Some("Verification code")),
        "PinInput must expose named TextInput"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Alert
            && n.live() == accesskit::Live::Assertive
            && n.label().as_deref() == Some("This code has expired.")
            && n.value().as_deref() == Some("This code has expired.")),
        "PinInput error must be an assertive Alert live region"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::List && n.label().as_deref() == Some("Checkout")),
        "Steps must expose named Role::List"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::ListItem && n.is_selected() == Some(true)),
        "Steps current item must expose aria_selected"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::ListItem
            && n.data().invalid() == Some(accesskit::Invalid::True)),
        "Errored Steps item must expose invalid state"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::ListItem && n.is_disabled()),
        "Disabled Steps item must expose disabled state"
    );

    // 5b. ProgressRing, ToggleGroup, FileUpload, TextField::secure, Range Slider, and Multi Combobox.
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::ProgressIndicator
                && n.label().as_deref() == Some("Medium upload")
                && n.data().numeric_value() == Some(65.0)
                && n.data().min_numeric_value() == Some(0.0)
                && n.data().max_numeric_value() == Some(100.0)),
        "ProgressRing must expose Role::ProgressIndicator with label and 0..=100 numeric value"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::Group && n.label().as_deref() == Some("Layout")),
        "ToggleGroup must expose named Role::Group"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Button
            && n.label().as_deref() == Some("Grid")
            && n.data().toggled() == Some(accesskit::Toggled::True)),
        "Selected ToggleGroup item must expose Toggled::True"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Button
            && n.label().as_deref() == Some("List")
            && n.data().toggled() == Some(accesskit::Toggled::False)),
        "Unselected ToggleGroup item must expose Toggled::False"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Button
            && n.label().as_deref() == Some("Archived")
            && n.is_disabled()),
        "Disabled ToggleGroup item must expose disabled state"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Button
            && n.label().as_deref() == Some("Bookmark")
            && n.data().toggled() == Some(accesskit::Toggled::True)),
        "Icon-only ToggleGroup item must keep its accessible label"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::Group
                && n.label().as_deref() == Some("Attachments")),
        "FileUpload must expose named Role::Group"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::Button
                && n.label().as_deref() == Some("Choose files")),
        "FileUpload must expose browse button from Labels"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Button
            && n.label().as_deref() == Some("Remove Project brief.pdf")),
        "FileUpload file row must expose formatted remove_item button"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Group
            && n.label().as_deref() == Some("Signed contract")
            && n.data().invalid() == Some(accesskit::Invalid::True)),
        "Errored FileUpload must expose Invalid::True"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Alert
            && n.live() == accesskit::Live::Assertive
            && n.label().as_deref() == Some("Upload a signed PDF before continuing.")
            && n.value().as_deref() == Some("Upload a signed PDF before continuing.")),
        "FileUpload error must be an assertive Alert live region"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Group
            && n.label().as_deref() == Some("Archived files")
            && n.is_disabled()),
        "Disabled FileUpload must expose disabled state"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::PasswordInput
                && n.label().as_deref() == Some("Password")),
        "TextField::secure(true) must expose Role::PasswordInput"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::Group
                && n.label().as_deref() == Some("Price range")),
        "Range Slider must expose named Role::Group"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Slider
            && n.label().as_deref() == Some("Price range, Start")
            && n.data().numeric_value() == Some(20.0)),
        "Range Slider start thumb must expose Role::Slider with Start label"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Slider
            && n.label().as_deref() == Some("Price range, End")
            && n.data().numeric_value() == Some(75.0)),
        "Range Slider end thumb must expose Role::Slider with End label"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::ComboBox
            && n.label().as_deref() == Some("Tags")
            && n.description().as_deref()
                == Some("Choose several tags, or type a new one. Backspace removes the last.")),
        "Multiple Combobox must expose named Role::ComboBox with description"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Button
            && n.label().as_deref() == Some("Remove Design")),
        "Multiple Combobox tag must expose formatted remove_item button"
    );

    // 6. Every Status/Alert live region must set live != Off AND both label & value (for macOS).
    let live_nodes: Vec<_> = nodes
        .iter()
        .filter(|n| matches!(n.role(), accesskit::Role::Status | accesskit::Role::Alert))
        .collect();
    assert!(!live_nodes.is_empty(), "expected live regions in preview");
    for node in live_nodes {
        assert_ne!(
            node.live(),
            accesskit::Live::Off,
            "Status/Alert node {:?} ({:?}) has Live::Off",
            node.label(),
            node.role()
        );
        assert!(
            node.label().is_some_and(|s| !s.is_empty())
                && node.value().is_some_and(|s| !s.is_empty()),
            "Live region {:?} must populate both label and value for cross-OS screen readers",
            node.id()
        );
    }

    harness.close(window);
}

fn check_preview_overlays(harness: &mut Harness) {
    for overlay in PreviewOverlay::ALL {
        let (window, _) = harness.open(|window, cx| {
            cx.new(|cx| DesignPreview::scripted(0.0, Some(overlay), window, cx))
        });
        harness.settle(window, FRAMES);
        let tree = harness.tree(window);
        let nodes = all_nodes(&tree);

        // No overlay may emit an unnamed Role::Dialog wrapper.
        let unnamed_dialogs: Vec<_> = nodes
            .iter()
            .filter(|n| n.role() == accesskit::Role::Dialog)
            .filter(|n| n.label().is_none_or(|label| label.trim().is_empty()))
            .map(|n| n.id())
            .collect();
        assert!(
            unnamed_dialogs.is_empty(),
            "overlay {overlay:?} emitted unnamed Role::Dialog nodes: {unnamed_dialogs:?}"
        );

        match overlay {
            PreviewOverlay::Menu => {
                assert!(
                    nodes.iter().any(|n| n.role() == accesskit::Role::Menu),
                    "Menu overlay must expose Role::Menu"
                );
                let items: Vec<_> = nodes
                    .iter()
                    .filter(|n| n.role() == accesskit::Role::MenuItem)
                    .collect();
                assert!(!items.is_empty(), "Menu overlay must contain MenuItems");
                assert!(items.iter().all(|item| item.label().is_some()));
                assert!(items.iter().any(|item| item.is_disabled()));
            }
            PreviewOverlay::Palette => {
                assert!(
                    nodes.iter().any(|n| n.role() == accesskit::Role::Dialog
                        && n.label().as_deref() == Some("Command palette")
                        && n.data().is_modal()),
                    "CommandPalette overlay must expose named modal Role::Dialog"
                );
                let options: Vec<_> = nodes
                    .iter()
                    .filter(|n| n.role() == accesskit::Role::ListBoxOption)
                    .collect();
                assert!(options.iter().any(|o| o.is_selected() == Some(true)));
                assert!(options.iter().any(|o| o.is_selected() == Some(false)));
            }
            PreviewOverlay::Popover => {
                let dialogs: Vec<_> = nodes
                    .iter()
                    .filter(|n| n.role() == accesskit::Role::Dialog)
                    .collect();
                assert_eq!(
                    dialogs.len(),
                    1,
                    "Popover overlay must expose exactly one Role::Dialog, found {}",
                    dialogs.len()
                );
                assert_eq!(
                    dialogs[0].label().as_deref(),
                    Some("Share the report"),
                    "Popover overlay must expose named Role::Dialog"
                );
            }
            PreviewOverlay::Select => {
                assert!(
                    nodes.iter().any(|n| n.role() == accesskit::Role::ListBox),
                    "Select overlay must expose Role::ListBox"
                );
                let options: Vec<_> = nodes
                    .iter()
                    .filter(|n| n.role() == accesskit::Role::ListBoxOption)
                    .collect();
                assert!(!options.is_empty());
                assert!(options.iter().any(|o| o.is_selected() == Some(true)));
                assert!(options.iter().any(|o| o.is_selected() == Some(false)));
            }
            PreviewOverlay::DatePicker => {
                assert!(
                    nodes.iter().any(|n| n.role() == accesskit::Role::Grid),
                    "DatePicker overlay must expose Role::Grid"
                );
                let weekdays = nodes
                    .iter()
                    .filter(|n| n.role() == accesskit::Role::ColumnHeader)
                    .count();
                assert!(weekdays >= 7, "DatePicker must expose 7 weekday headers");
                let days = nodes
                    .iter()
                    .filter(|n| n.role() == accesskit::Role::GridCell)
                    .count();
                assert!(days >= 28, "DatePicker must expose month days");
            }
            PreviewOverlay::DateRange => {
                assert!(
                    nodes.iter().any(|n| n.role() == accesskit::Role::Grid
                        && n.data().is_multiselectable()),
                    "DateRangePicker grid must be multiselectable"
                );
                assert!(
                    nodes.iter().any(|n| n.role() == accesskit::Role::Status
                        && n.live() == accesskit::Live::Polite
                        && n.value().is_some_and(|v| !v.is_empty())),
                    "DateRangePicker summary must be a polite live region with value"
                );
            }
            PreviewOverlay::Dialog => {
                assert!(
                    nodes.iter().any(|n| n.role() == accesskit::Role::Dialog
                        && n.label().as_deref() == Some("Delete the weekly report?")
                        && n.data().is_modal()),
                    "Dialog overlay must expose named modal Role::Dialog"
                );
                assert!(
                    nodes.iter().any(|n| n.role() == accesskit::Role::Label
                        && n.value().is_some_and(|v| v.contains("cannot be undone"))),
                    "Dialog description must be exposed in AccessKit"
                );
            }
            PreviewOverlay::Drawer => {
                assert!(
                    nodes
                        .iter()
                        .any(|node| node.role() == accesskit::Role::Dialog
                            && node.label().as_deref() == Some("Project details")
                            && node.data().is_modal()),
                    "Drawer overlay must expose named modal Role::Dialog"
                );
                assert!(
                    nodes
                        .iter()
                        .any(|node| node.role() == accesskit::Role::Button
                            && node.label().as_deref() == Some("Close"))
                );
                assert!(
                    nodes
                        .iter()
                        .any(|node| node.role() == accesskit::Role::Button
                            && node.label().as_deref() == Some("Done"))
                );
            }
            PreviewOverlay::Toast => {
                assert!(
                    nodes.iter().any(|n| n.role() == accesskit::Role::Status
                        && n.live() == accesskit::Live::Polite
                        && n.label().is_some_and(|l| !l.is_empty())
                        && n.value().is_some_and(|v| !v.is_empty())),
                    "Toast overlay must expose polite live region with label and value"
                );
            }
            PreviewOverlay::ColorPicker => {
                assert!(
                    nodes
                        .iter()
                        .any(|node| node.role() == accesskit::Role::Dialog
                            && node.label().as_deref() == Some("Accent color"))
                );
                for label in ["Hue", "Color area"] {
                    assert!(
                        nodes
                            .iter()
                            .any(|node| node.role() == accesskit::Role::Slider
                                && node.label().as_deref() == Some(label)
                                && node.data().numeric_value().is_some())
                    );
                }
                assert!(
                    nodes
                        .iter()
                        .any(|node| node.role() == accesskit::Role::Button
                            && node.label().as_deref() == Some("#FFFFFF"))
                );
            }
            PreviewOverlay::HoverCard => {
                assert!(
                    nodes
                        .iter()
                        .any(|node| node.role() == accesskit::Role::Button
                            && node.label().as_deref() == Some("Copy team name"))
                );
                assert!(
                    nodes
                        .iter()
                        .any(|node| node.role() == accesskit::Role::Button
                            && node.label().as_deref() == Some("Project owner"))
                );
                assert!(nodes.iter().any(|node| node.label().as_deref()
                    == Some("Design systems team")
                    || node.value().as_deref() == Some("Design systems team")));
            }
            PreviewOverlay::Tooltip => {
                assert!(
                    nodes.iter().any(|n| n.role() == accesskit::Role::Tooltip
                        && n.label().is_some_and(|l| !l.is_empty())
                        && n.value().is_some_and(|v| !v.is_empty())),
                    "Tooltip overlay must expose non-empty Role::Tooltip"
                );
            }
        }

        harness.close(window);
    }
}

struct ReviewsView;
impl Render for ReviewsView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div()
            .size_full()
            .flex()
            .flex_col()
            .child(acme_ui::Rating::new("review", "Review").allow_half(true))
            .child(
                acme_ui::Carousel::new(
                    "reports",
                    "Reports",
                    vec![
                        acme_ui::CarouselItem::new("a", "Design", div().child("Design review")),
                        acme_ui::CarouselItem::new("b", "Release", div().child("Release notes")),
                    ],
                )
                .looping(true),
            )
    }
}
fn check_reviews(harness: &mut Harness) {
    let (window, _) = harness.open(|_, cx| cx.new(|_| ReviewsView));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("open");
    harness.settle(window, 2);
    harness.dispatch_key(window, "right");
    let tree = harness.tree(window);
    let slider = tree.state().focus().expect("rating");
    assert_eq!(slider.role(), accesskit::Role::Slider);
    assert_eq!(slider.data().numeric_value(), Some(0.5));
    for label in ["Previous slide", "Next slide", "Design", "Release"] {
        assert!(
            all_nodes(&tree)
                .iter()
                .any(|node| node.role() == accesskit::Role::Button
                    && node.label().as_deref() == Some(label))
        );
    }
    harness.close(window);
}

struct OutlineView;
impl Render for OutlineView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let mut branch = acme_ui::TreeNode::new("branch", "Source");
        branch
            .children
            .push(acme_ui::TreeNode::new("file", "Application"));
        div().size_full().child(acme_ui::TreeView::new(
            "outline",
            "Project files",
            vec![branch],
        ))
    }
}
struct PanesView;
impl Render for PanesView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let mut first = acme_ui::SplitterPanel::new("left", div().child("Files"));
        first.min_size = 20.0;
        let mut second = acme_ui::SplitterPanel::new("right", div().child("Contents"));
        second.min_size = 30.0;
        acme_ui::Splitter::new("panes", "Workspace", vec![first, second])
    }
}

fn check_outline_and_panes(harness: &mut Harness) {
    let (window, _) = harness.open(|_, cx| cx.new(|_| OutlineView));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("open");
    harness.settle(window, 2);
    harness.dispatch_key(window, "right");
    harness.dispatch_key(window, "right");
    let tree = harness.tree(window);
    let current = tree.state().focus().expect("tree has focus");
    assert_eq!(current.role(), accesskit::Role::TreeItem);
    assert_eq!(current.label().as_deref(), Some("Application"));
    assert_eq!(current.data().level(), Some(2));
    harness.dispatch_key(window, "enter");
    let tree = harness.tree(window);
    assert_eq!(
        tree.state()
            .focus()
            .expect("tree item")
            .data()
            .is_selected(),
        Some(true)
    );
    harness.close(window);

    let (window, _) = harness.open(|_, cx| cx.new(|_| PanesView));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("open");
    harness.settle(window, 2);
    for (key, expected) in [("right", 51.0), ("end", 70.0), ("home", 20.0)] {
        harness.dispatch_key(window, key);
        let tree = harness.tree(window);
        let handle = tree.state().focus().expect("separator");
        assert_eq!(handle.role(), accesskit::Role::Splitter);
        assert_eq!(handle.label().as_deref(), Some("Resize pane"));
        assert_eq!(handle.data().numeric_value(), Some(expected));
    }
    harness.close(window);
}

struct DisabledBranchView;
impl Render for DisabledBranchView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let mut archive = acme_ui::TreeNode::new("archive", "Archive");
        archive.disabled = true;
        archive
            .children
            .push(acme_ui::TreeNode::new("old", "Old reports"));
        div().size_full().child(
            acme_ui::TreeView::new(
                "outline",
                "Project files",
                vec![archive, acme_ui::TreeNode::new("notes", "Notes")],
            )
            .expanded(vec!["archive".into()]),
        )
    }
}

struct HoverCardView;
impl Render for HoverCardView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div()
            .size_full()
            .flex()
            .flex_col()
            .items_start()
            .child(button("before", "Before"))
            .child(
                acme_ui::HoverCard::new("owner-card")
                    .open_delay(HOVER_DELAY)
                    .close_delay(HOVER_DELAY)
                    .trigger(button("owner", "Owner"))
                    .child(button("copy", "Copy name"))
                    .child(button("mail", "Send mail")),
            )
            .child(button("after", "After"))
    }
}

/// Longer than the two frames that follow a key, and shorter than four.
const HOVER_DELAY: Duration = Duration::from_millis(400);

struct OutlineKeysView;
impl Render for OutlineKeysView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let mut source = acme_ui::TreeNode::new("source", "Source");
        source
            .children
            .push(acme_ui::TreeNode::new("app", "Application"));
        let mut docs = acme_ui::TreeNode::new("docs", "Docs");
        docs.children.push(acme_ui::TreeNode::new("guide", "Guide"));
        div().size_full().child(
            acme_ui::TreeView::new(
                "outline",
                "Project files",
                vec![source, docs, acme_ui::TreeNode::new("notes", "Notes")],
            )
            .multiple(true),
        )
    }
}

struct ThreePanesView;
impl Render for ThreePanesView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        acme_ui::Splitter::new(
            "panes",
            "Workspace",
            ["Files", "Contents", "Details"]
                .map(|name| acme_ui::SplitterPanel::new(name, div().child(name)))
                .into(),
        )
    }
}

/// The middle of a node, in the window's coordinates. AccessKit has it in device pixels.
fn middle(harness: &mut Harness, window: AnyWindowHandle, node: &Node<'_>) -> Point<Pixels> {
    let rect = node.bounding_box().expect("the node has bounds");
    let scale = harness
        .cx
        .update_window(window, |_, window, _| f64::from(window.scale_factor()))
        .expect("window is open");
    point(
        px((f64::midpoint(rect.x0, rect.x1) / scale) as f32),
        px((f64::midpoint(rect.y0, rect.y1) / scale) as f32),
    )
}

fn middle_of(
    harness: &mut Harness,
    window: AnyWindowHandle,
    role: accesskit::Role,
    label: &str,
) -> Point<Pixels> {
    let tree = harness.tree(window);
    let node = all_nodes(&tree)
        .into_iter()
        .find(|node| node.role() == role && node.label().as_deref() == Some(label))
        .unwrap_or_else(|| panic!("{label} is drawn"));
    middle(harness, window, &node)
}

fn has_button(harness: &Harness, window: AnyWindowHandle, label: &str) -> bool {
    let tree = harness.tree(window);
    all_nodes(&tree).iter().any(|node| {
        node.role() == accesskit::Role::Button && node.label().as_deref() == Some(label)
    })
}

fn focused_label(harness: &Harness, window: AnyWindowHandle) -> Option<String> {
    let tree = harness.tree(window);
    let node = tree.state().focus()?;
    node.label()
}

fn check_hover_card(harness: &mut Harness) {
    let (window, _) = harness.open(|_, cx| cx.new(|_| HoverCardView));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 1);
    assert_eq!(focused_label(harness, window).as_deref(), Some("Before"));

    // Focus on the trigger opens the card, once the delay has passed.
    harness.dispatch_key(window, "tab");
    assert_eq!(focused_label(harness, window).as_deref(), Some("Owner"));
    assert!(
        !has_button(harness, window, "Copy name"),
        "HoverCard must wait for its open delay"
    );
    harness.settle(window, 3);
    assert!(
        has_button(harness, window, "Copy name"),
        "HoverCard must open when its trigger is focused"
    );

    // The card follows its trigger in the tab order, and the page follows the card.
    harness.dispatch_key(window, "tab");
    assert_eq!(focused_label(harness, window).as_deref(), Some("Copy name"));
    harness.dispatch_key(window, "tab");
    assert_eq!(focused_label(harness, window).as_deref(), Some("Send mail"));
    harness.settle(window, 5);
    assert!(
        has_button(harness, window, "Copy name"),
        "HoverCard must stay open while the focus is in it"
    );
    harness.dispatch_key(window, "tab");
    assert_eq!(focused_label(harness, window).as_deref(), Some("After"));
    assert!(
        has_button(harness, window, "Copy name"),
        "HoverCard must wait for its close delay"
    );
    harness.settle(window, 3);
    assert!(
        !has_button(harness, window, "Copy name"),
        "HoverCard must close when the focus leaves it"
    );

    // Back from the first control of the card is the trigger, and the card stays.
    harness.dispatch_key(window, "shift-tab");
    assert_eq!(focused_label(harness, window).as_deref(), Some("Owner"));
    harness.settle(window, 3);
    harness.dispatch_key(window, "tab");
    harness.dispatch_key(window, "shift-tab");
    assert_eq!(focused_label(harness, window).as_deref(), Some("Owner"));
    harness.settle(window, 3);
    assert!(has_button(harness, window, "Copy name"));

    // Escape closes it at once and hands the focus in it back to the trigger.
    harness.dispatch_key(window, "tab");
    assert_eq!(focused_label(harness, window).as_deref(), Some("Copy name"));
    harness.dispatch_key(window, "escape");
    assert!(
        !has_button(harness, window, "Copy name"),
        "Escape must close the HoverCard"
    );
    assert_eq!(focused_label(harness, window).as_deref(), Some("Owner"));
    harness.settle(window, 4);
    assert!(
        !has_button(harness, window, "Copy name"),
        "a dismissed HoverCard must not open again for the focus it was dismissed with"
    );

    // The pointer opens it after the delay, and closes it though the trigger has the focus.
    let trigger = middle_of(harness, window, accesskit::Role::Button, "Owner");
    harness.mouse_move(window, trigger, false);
    harness.settle(window, 1);
    assert!(
        !has_button(harness, window, "Copy name"),
        "HoverCard must wait for its open delay under the pointer"
    );
    harness.settle(window, 3);
    assert!(
        has_button(harness, window, "Copy name"),
        "HoverCard must open under the pointer"
    );
    // The card keeps itself open while the pointer is on it.
    let inside = middle_of(harness, window, accesskit::Role::Button, "Send mail");
    harness.mouse_move(window, inside, false);
    harness.settle(window, 5);
    assert!(
        has_button(harness, window, "Copy name"),
        "HoverCard must stay open while the pointer is on it"
    );
    harness.mouse_move(window, point(px(WIDTH - 20.0), px(HEIGHT - 20.0)), false);
    harness.settle(window, 5);
    assert!(
        !has_button(harness, window, "Copy name"),
        "HoverCard must close when the pointer leaves, after an Escape with the focus on its trigger"
    );
    harness.close(window);
}

fn selected_rows(harness: &Harness, window: AnyWindowHandle) -> Vec<String> {
    let tree = harness.tree(window);
    all_nodes(&tree)
        .iter()
        .filter(|node| node.role() == accesskit::Role::TreeItem && node.is_selected() == Some(true))
        .filter_map(|node| node.label())
        .collect()
}

fn check_tree_keyboard(harness: &mut Harness) {
    let (window, _) = harness.open(|_, cx| cx.new(|_| OutlineKeysView));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);

    // Enter on a branch selects it and opens it, as a click does.
    harness.dispatch_key(window, "enter");
    assert_eq!(selected_rows(harness, window), ["Source"]);
    harness.dispatch_key(window, "down");
    assert_eq!(
        focused_label(harness, window).as_deref(),
        Some("Application"),
        "Enter must expand the branch it selects"
    );
    // Space selects that row alone, in a multiple selection too.
    harness.dispatch_key(window, "space");
    assert_eq!(selected_rows(harness, window), ["Application"]);
    // Enter again closes the branch.
    harness.dispatch_key(window, "up");
    harness.dispatch_key(window, "enter");
    harness.dispatch_key(window, "down");
    assert_eq!(focused_label(harness, window).as_deref(), Some("Docs"));

    // The asterisk opens the branches beside the row, and is not a letter to look for.
    harness.dispatch_key(window, "*");
    assert_eq!(focused_label(harness, window).as_deref(), Some("Docs"));
    let tree = harness.tree(window);
    for label in ["Application", "Guide"] {
        assert!(
            all_nodes(&tree)
                .iter()
                .any(|node| node.role() == accesskit::Role::TreeItem
                    && node.label().as_deref() == Some(label)),
            "* must expand the branch that holds {label}"
        );
    }

    // A letter finds the next row that starts with it.
    harness.dispatch_key(window, "n");
    assert_eq!(focused_label(harness, window).as_deref(), Some("Notes"));
    harness.close(window);

    // Left from the child of a disabled branch has no row to go to, and keeps the focus.
    let (window, _) = harness.open(|_, cx| cx.new(|_| DisabledBranchView));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    assert_eq!(
        focused_label(harness, window).as_deref(),
        Some("Old reports")
    );
    harness.dispatch_key(window, "left");
    assert_eq!(
        focused_label(harness, window).as_deref(),
        Some("Old reports"),
        "Left must not move the focus to a disabled row"
    );
    harness.dispatch_key(window, "down");
    assert_eq!(focused_label(harness, window).as_deref(), Some("Notes"));
    harness.close(window);
}

fn check_three_panes(harness: &mut Harness) {
    let (window, _) = harness.open(|_, cx| cx.new(|_| ThreePanesView));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    let separator = |harness: &Harness| {
        let tree = harness.tree(window);
        let node = tree.state().focus().expect("a separator has the focus");
        assert_eq!(node.role(), accesskit::Role::Splitter);
        (
            node.data().numeric_value(),
            node.data().min_numeric_value(),
            node.data().max_numeric_value(),
        )
    };
    assert_eq!(separator(harness), (Some(33.0), Some(0.0), Some(100.0)));

    // End takes the pane beside the separator and then the one beyond it.
    harness.dispatch_key(window, "end");
    assert_eq!(separator(harness), (Some(100.0), Some(0.0), Some(100.0)));
    // F6 goes to the next separator and around; with Shift, back.
    harness.dispatch_key(window, "f6");
    assert_eq!(separator(harness).0, Some(0.0));
    harness.dispatch_key(window, "f6");
    assert_eq!(separator(harness).0, Some(100.0));
    harness.dispatch_key(window, "shift-f6");
    assert_eq!(separator(harness).0, Some(0.0));
    harness.dispatch_key(window, "shift-f6");

    // A double click puts the pane before the separator back to the size it started with.
    let tree = harness.tree(window);
    let first = tree.state().focus().expect("the first separator");
    let at = middle(harness, window, &first);
    harness.click(window, at, 2);
    assert_eq!(separator(harness).0, Some(33.0));
    harness.close(window);
}

fn check_color_picker(harness: &mut Harness) {
    let (window, _) = harness.open(|window, cx| {
        cx.new(|cx| DesignPreview::scripted(0.0, Some(PreviewOverlay::ColorPicker), window, cx))
    });
    harness.settle(window, FRAMES);
    let tree = harness.tree(window);
    let nodes = all_nodes(&tree);
    // The trigger is named for its field and reports the color as its value.
    for (label, value) in [("Accent color", "#3366CC"), ("Locked color", "#663399")] {
        assert!(
            nodes
                .iter()
                .any(|node| node.role() == accesskit::Role::Button
                    && node.label().as_deref() == Some(label)
                    && node.value().as_deref() == Some(value)),
            "ColorPicker trigger must be {label} with the value {value}"
        );
    }
    for (label, value, maximum) in [("Color area", 75.0, 100.0), ("Hue", 220.0, 360.0)] {
        let slider = nodes
            .iter()
            .find(|node| {
                node.role() == accesskit::Role::Slider && node.label().as_deref() == Some(label)
            })
            .unwrap_or_else(|| panic!("{label} is a slider"));
        assert_eq!(slider.value().as_deref(), Some("#3366CC"));
        let numeric = slider.data().numeric_value().expect("a numeric value");
        assert!((numeric - value).abs() < 0.001, "{label} is {numeric}");
        assert_eq!(slider.data().min_numeric_value(), Some(0.0));
        assert_eq!(slider.data().max_numeric_value(), Some(maximum));
    }
    // The swatch of the color in effect is the pressed one.
    let pressed: Vec<_> = ["#3366CC", "#EB6500", "#FFFFFF", "#000000"]
        .into_iter()
        .map(|hex| {
            nodes
                .iter()
                .find(|node| {
                    node.role() == accesskit::Role::Button
                        && node.label().as_deref() == Some(hex)
                        && node.value().is_none()
                })
                .unwrap_or_else(|| panic!("{hex} is a swatch"))
                .data()
                .toggled()
        })
        .collect();
    assert_eq!(
        pressed,
        [
            Some(accesskit::Toggled::True),
            Some(accesskit::Toggled::False),
            Some(accesskit::Toggled::False),
            Some(accesskit::Toggled::False)
        ]
    );

    // A press that leaves the area goes on choosing, at the edge it left by.
    let saturation = |harness: &Harness| {
        let tree = harness.tree(window);
        all_nodes(&tree)
            .into_iter()
            .find(|node| {
                node.role() == accesskit::Role::Slider
                    && node.label().as_deref() == Some("Color area")
            })
            .and_then(|node| node.data().numeric_value())
            .expect("the area has a value")
    };
    let center = middle_of(harness, window, accesskit::Role::Slider, "Color area");
    harness.mouse_down(window, center);
    assert!((saturation(harness) - 50.0).abs() < 0.5);
    harness.mouse_move(window, point(center.x + px(20.0), center.y), true);
    let outside = point(center.x + px(400.0), center.y);
    harness.mouse_move(window, outside, true);
    assert!(
        (saturation(harness) - 100.0).abs() < 0.001,
        "the area must follow a press that has left it"
    );
    let back = point(center.x - px(400.0), center.y);
    harness.mouse_move(window, back, true);
    assert!(saturation(harness).abs() < 0.001);
    harness.mouse_up(window, back);
    assert!(saturation(harness).abs() < 0.001);
    harness.close(window);
}

struct DialogAndPopoverKeyboardView {
    dialog_open: bool,
    popover_open: bool,
}

impl Render for DialogAndPopoverKeyboardView {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        div()
            .size_full()
            .child(
                button("open-dialog", "Open confirmation").on_click(cx.listener(
                    |this, _, _, cx| {
                        this.dialog_open = true;
                        cx.notify();
                    },
                )),
            )
            .child(
                Dialog::new("confirm-dialog", "Confirm action")
                    .open(self.dialog_open)
                    .description("Are you sure?")
                    .action(button("confirm-cancel", "Cancel").on_click(cx.listener(
                        |this, _, _, cx| {
                            this.dialog_open = false;
                            cx.notify();
                        },
                    )))
                    .on_close(cx.listener(|this, (), _, cx| {
                        this.dialog_open = false;
                        cx.notify();
                    })),
            )
            .child(
                Popover::new("share-pop", "Share link")
                    .open(self.popover_open)
                    .on_open_change(cx.listener(|this, open: &bool, _, cx| {
                        this.popover_open = *open;
                        cx.notify();
                    }))
                    .trigger(button("share-trigger", "Share"))
                    .child(button("copy-link", "Copy link")),
            )
    }
}

struct MenuKeyboardView;

impl Render for MenuKeyboardView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div().size_full().child(
            Menu::new("actions", "Actions")
                .trigger(button("menu-trigger", "Actions"))
                .item(MenuItem::new("Rename"))
                .item(MenuItem::new("Duplicate").disabled(true))
                .item(MenuItem::new("Archive")),
        )
    }
}

struct TimePickerTypeaheadView {
    value: Option<SharedString>,
}

impl Render for TimePickerTypeaheadView {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let mut picker = TimePicker::new("meeting", "Meeting time")
            .locale("en-GB")
            .step(60)
            .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                this.value = Some(value.clone());
                cx.notify();
            }));
        if let Some(value) = &self.value {
            picker = picker.value(value.clone());
        }
        div().size_full().child(picker)
    }
}

struct SearchEscapeView {
    input: Entity<InputState>,
}

impl Render for SearchEscapeView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div()
            .size_full()
            .child(SearchField::new("query", "Search", &self.input))
    }
}

struct ComboboxEmptyView;

impl Render for ComboboxEmptyView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div().size_full().child(Combobox::new(
            "city",
            "City",
            [SelectOption::new("seoul", "Seoul")],
        ))
    }
}

struct TodayCalendarView;

impl Render for TodayCalendarView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let today = chrono::Local::now().date_naive();
        div().size_full().child(
            DatePicker::new("today-picker", "Day")
                .value(today)
                .min(today - chrono::Days::new(3))
                .max(today + chrono::Days::new(3)),
        )
    }
}

struct ToastQueueView {
    toasts: Vec<QueuedToast>,
}

impl Render for ToastQueueView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div()
            .size_full()
            .child(ToastQueue::new("queue", self.toasts.clone()))
    }
}

struct ToggleGroupKeyboardView {
    values: Vec<SharedString>,
}

impl Render for ToggleGroupKeyboardView {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        div().size_full().child(
            ToggleGroup::new(
                "fmt",
                "Formatting",
                [
                    ToggleGroupOption::new("bold", "Bold"),
                    ToggleGroupOption::new("italic", "Italic").disabled(true),
                    ToggleGroupOption::new("underline", "Underline"),
                ],
            )
            .multiple(true)
            .values(self.values.clone())
            .on_values_change(cx.listener(|this, values: &[SharedString], _, cx| {
                this.values = values.to_vec();
                cx.notify();
            })),
        )
    }
}

struct RangeSliderKeyboardView {
    values: (f32, f32),
}

impl Render for RangeSliderKeyboardView {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        div().size_full().child(
            Slider::range("price", "Price", self.values)
                .min(0.0)
                .max(100.0)
                .step(10.0)
                .on_values_change(cx.listener(|this, values: &(f32, f32), _, cx| {
                    this.values = *values;
                    cx.notify();
                })),
        )
    }
}

struct MultiComboboxView {
    values: Vec<SharedString>,
}

impl Render for MultiComboboxView {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        div().size_full().child(
            Combobox::multiple(
                "cities",
                "Cities",
                [
                    SelectOption::new("seoul", "Seoul"),
                    SelectOption::new("osaka", "Osaka"),
                ],
            )
            .values(self.values.clone())
            .error(
                self.values
                    .is_empty()
                    .then_some("Select at least one city."),
            )
            .on_values_change(cx.listener(|this, values: &[SharedString], _, cx| {
                this.values = values.to_vec();
                cx.notify();
            })),
        )
    }
}

fn check_keyboard_and_live_behaviors(harness: &mut Harness) {
    check_reviews(harness);
    check_outline_and_panes(harness);
    // 1. Menu trigger Button directly exposes has_popup + expanded, focuses its first enabled
    // item on open, ArrowDown skips disabled items right away, and Escape restores focus.
    let (window, _) = harness.open(|_, cx| cx.new(|_| MenuKeyboardView));
    harness.settle(window, 3);
    {
        let tree = harness.tree(window);
        let trigger = all_nodes(&tree)
            .into_iter()
            .find(|n| {
                n.role() == accesskit::Role::Button && n.label().as_deref() == Some("Actions")
            })
            .expect("Actions trigger button present");
        assert_eq!(trigger.data().has_popup(), Some(accesskit::HasPopup::Menu));
        assert_eq!(trigger.data().is_expanded(), Some(false));
    }
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    harness.dispatch_key(window, "enter");
    let tree = harness.tree(window);
    assert!(
        all_nodes(&tree)
            .iter()
            .any(|n| n.role() == accesskit::Role::Button
                && n.label().as_deref() == Some("Actions")
                && n.data().is_expanded() == Some(true)),
        "Menu trigger Button must report expanded=true while open"
    );
    assert_eq!(
        tree.state().focus().and_then(|n| n.label()).as_deref(),
        Some("Rename"),
        "Menu should focus its first enabled item on open"
    );
    harness.dispatch_key(window, "down");
    let tree = harness.tree(window);
    assert_eq!(
        tree.state().focus().and_then(|n| n.label()).as_deref(),
        Some("Archive"),
        "ArrowDown immediately moves across disabled items without needing Tab first"
    );
    harness.dispatch_key(window, "escape");
    let tree = harness.tree(window);
    assert_eq!(
        tree.state().focus().and_then(|n| n.label()).as_deref(),
        Some("Actions"),
        "Escape should close the menu and restore focus to its trigger"
    );
    harness.close(window);

    // 2. TimePicker supports typing the hour to jump directly to matching times.
    let (window, _) = harness.open(|_, cx| cx.new(|_| TimePickerTypeaheadView { value: None }));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    harness.dispatch_key(window, "enter");
    harness.dispatch_key(window, "1");
    harness.dispatch_key(window, "4");
    let tree = harness.tree(window);
    let focused_time = tree.state().focus().and_then(|n| n.label());
    assert!(
        focused_time
            .as_deref()
            .is_some_and(|label| label.starts_with("14:")),
        "typing '14' in TimePicker should focus 14:00, got {focused_time:?}"
    );
    harness.close(window);

    // 3. SearchField clears non-empty text on Escape and keeps Role::SearchInput.
    let (window, view) = harness.open(|window, cx| {
        let input = cx.new(|cx| InputState::new(window, cx).default_value("buttons"));
        cx.new(|_| SearchEscapeView { input })
    });
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| {
            let input = view.read(cx).input.clone();
            input.update(cx, |state, cx| state.focus(window, cx));
        })
        .expect("window is open");
    harness.settle(window, 2);
    let tree = harness.tree(window);
    assert!(
        all_nodes(&tree)
            .iter()
            .any(|n| n.role() == accesskit::Role::SearchInput
                && n.label().as_deref() == Some("Search")),
        "SearchField must expose Role::SearchInput named Search"
    );
    harness.dispatch_key(window, "escape");
    let value = harness
        .cx
        .read(|cx| view.read(cx).input.read(cx).value().to_string());
    assert_eq!(value, "", "Escape should clear a non-empty SearchField");
    harness.close(window);

    // 4. Combobox empty state announces via polite live region with label and value.
    let (window, _) = harness.open(|_, cx| cx.new(|_| ComboboxEmptyView));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    harness.cx.simulate_input(window, "z");
    harness.settle(window, 3);
    let tree = harness.tree(window);
    assert!(
        all_nodes(&tree)
            .iter()
            .any(|n| n.role() == accesskit::Role::Status
                && n.live() == accesskit::Live::Polite
                && n.label().as_deref() == Some("No matches")
                && n.value().as_deref() == Some("No matches")),
        "Combobox empty state must be a polite live region with value"
    );
    harness.close(window);

    // 5. DatePicker marks today's cell with AriaCurrent::Date.
    let (window, _) = harness.open(|_, cx| cx.new(|_| TodayCalendarView));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    harness.dispatch_key(window, "enter");
    let tree = harness.tree(window);
    assert!(
        all_nodes(&tree)
            .iter()
            .any(|n| n.role() == accesskit::Role::GridCell
                && n.data().aria_current() == Some(accesskit::AriaCurrent::Date)),
        "DatePicker must mark today's GridCell with AriaCurrent::Date"
    );
    harness.close(window);

    // 6. ToastQueue emits distinct AccessKit nodes with Live::Polite + value for sequential toasts.
    let (window, view) = harness.open(|_, cx| {
        cx.new(|_| ToastQueueView {
            toasts: vec![
                QueuedToast::new(1, "Saved").duration(Duration::ZERO),
                QueuedToast::new(2, "Published").duration(Duration::ZERO),
            ],
        })
    });
    harness.settle(window, FRAMES);
    let tree1 = harness.tree(window);
    let toast1 = all_nodes(&tree1)
        .into_iter()
        .find(|n| {
            n.role() == accesskit::Role::Status
                && n.live() == accesskit::Live::Polite
                && n.value().as_deref() == Some("Saved")
        })
        .map(|n| n.id())
        .expect("first queued toast exposed as polite live region");
    harness.cx.update(|cx| {
        view.update(cx, |this, cx| {
            this.toasts.remove(0);
            cx.notify();
        });
    });
    harness.settle(window, FRAMES);
    let tree2 = harness.tree(window);
    let toast2 = all_nodes(&tree2)
        .into_iter()
        .find(|n| {
            n.role() == accesskit::Role::Status
                && n.live() == accesskit::Live::Polite
                && n.value().as_deref() == Some("Published")
        })
        .map(|n| n.id())
        .expect("second queued toast exposed as polite live region");
    assert_ne!(
        toast1, toast2,
        "consecutive queued toasts must emit distinct AccessKit NodeIds"
    );
    harness.close(window);

    // 7. ToggleGroup roving focus skips disabled items and updates AccessKit toggled state.
    let (window, _) = harness.open(|_, cx| cx.new(|_| ToggleGroupKeyboardView { values: vec![] }));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    harness.dispatch_key_press(window, "space");
    harness.dispatch_key(window, "right");
    let tree = harness.tree(window);
    assert_eq!(
        tree.state().focus().and_then(|n| n.label()).as_deref(),
        Some("Underline"),
        "ToggleGroup ArrowRight must skip disabled Italic and focus Underline"
    );
    harness.dispatch_key_press(window, "enter");
    let tree = harness.tree(window);
    let nodes = all_nodes(&tree);
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Button
            && n.label().as_deref() == Some("Bold")
            && n.data().toggled() == Some(accesskit::Toggled::True)),
        "Bold must be toggled on"
    );
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Button
            && n.label().as_deref() == Some("Underline")
            && n.data().toggled() == Some(accesskit::Toggled::True)),
        "Underline must be toggled on"
    );
    harness.close(window);

    // 8. Range Slider exposes two independent thumbs and adjusts each without crossing.
    let (window, _) = harness.open(|_, cx| {
        cx.new(|_| RangeSliderKeyboardView {
            values: (30.0, 40.0),
        })
    });
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    harness.dispatch_key(window, "right");
    harness.dispatch_key(window, "right");
    let tree = harness.tree(window);
    let nodes = all_nodes(&tree);
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::Slider
            && n.label().as_deref() == Some("Price, Start")
            && n.data().numeric_value() == Some(40.0)),
        "Start thumb must advance to 40 and stop at End thumb"
    );
    harness.close(window);

    // 9. Multi-select Combobox exposes invalid/description, multiselectable ListBox, and keeps
    // list open on selection.
    let (window, _) = harness.open(|_, cx| cx.new(|_| MultiComboboxView { values: vec![] }));
    harness.settle(window, 3);
    let tree = harness.tree(window);
    let nodes = all_nodes(&tree);
    assert!(
        nodes.iter().any(|n| n.role() == accesskit::Role::ComboBox
            && n.label().as_deref() == Some("Cities")
            && n.description().as_deref() == Some("Select at least one city.")
            && n.data().invalid() == Some(accesskit::Invalid::True)),
        "Errored multiple Combobox must expose invalid state and error description on Role::ComboBox"
    );
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    harness.cx.simulate_input(window, "os");
    harness.settle(window, 2);
    harness.dispatch_key(window, "enter");
    let tree = harness.tree(window);
    let nodes = all_nodes(&tree);
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::ListBox && n.data().is_multiselectable()),
        "Multiple Combobox must expose multiselectable ListBox and keep it open after toggle"
    );
    assert!(
        nodes
            .iter()
            .any(|n| n.role() == accesskit::Role::Button
                && n.label().as_deref() == Some("Remove Osaka")),
        "Multiple Combobox must render removable tag button for chosen option"
    );
    harness.close(window);

    // 10. Dialog & Popover keyboard open, modal/single-dialog/trigger semantics, Escape focus return.
    let (window, _) = harness.open(|_, cx| {
        cx.new(|_| DialogAndPopoverKeyboardView {
            dialog_open: false,
            popover_open: false,
        })
    });
    harness.settle(window, 3);
    {
        let tree = harness.tree(window);
        let share = all_nodes(&tree)
            .into_iter()
            .find(|n| n.role() == accesskit::Role::Button && n.label().as_deref() == Some("Share"))
            .expect("Share trigger button present");
        assert_eq!(share.data().has_popup(), Some(accesskit::HasPopup::Dialog));
        assert_eq!(share.data().is_expanded(), Some(false));
    }
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    assert_eq!(
        focused_label(harness, window).as_deref(),
        Some("Open confirmation")
    );
    harness.dispatch_key_press(window, "enter");
    {
        let tree = harness.tree(window);
        let dialogs: Vec<_> = all_nodes(&tree)
            .into_iter()
            .filter(|n| n.role() == accesskit::Role::Dialog)
            .collect();
        assert_eq!(dialogs.len(), 1);
        assert_eq!(dialogs[0].label().as_deref(), Some("Confirm action"));
        assert!(dialogs[0].data().is_modal());
        assert_eq!(
            tree.state().focus().and_then(|n| n.label()).as_deref(),
            Some("Confirm action")
        );
    }
    harness.dispatch_key(window, "escape");
    assert_eq!(
        focused_label(harness, window).as_deref(),
        Some("Open confirmation"),
        "Escape should close Dialog and restore focus to its opener"
    );

    harness.dispatch_key(window, "tab");
    assert_eq!(focused_label(harness, window).as_deref(), Some("Share"));
    harness.dispatch_key(window, "enter");
    {
        let tree = harness.tree(window);
        let nodes = all_nodes(&tree);
        let dialogs: Vec<_> = nodes
            .iter()
            .filter(|n| n.role() == accesskit::Role::Dialog)
            .collect();
        assert_eq!(dialogs.len(), 1);
        assert_eq!(dialogs[0].label().as_deref(), Some("Share link"));
        assert!(!dialogs[0].data().is_modal());
        assert!(
            nodes.iter().any(|n| n.role() == accesskit::Role::Button
                && n.label().as_deref() == Some("Share")
                && n.data().is_expanded() == Some(true)),
            "Popover trigger Button must report expanded=true while open"
        );
    }
    harness.dispatch_key(window, "escape");
    assert_eq!(
        focused_label(harness, window).as_deref(),
        Some("Share"),
        "Escape should close Popover and restore focus to its trigger"
    );
    harness.close(window);

    // Keep NaiveDate imported check used by asserting a sanity parse.
    assert!(NaiveDate::from_ymd_opt(2026, 3, 14).is_some());
}

/// How many rows a long list may draw into a window of this height: those in view and a few
/// around them, never the two thousand it has.
const ROWS_IN_VIEW: usize = 80;

fn count_of(harness: &Harness, window: AnyWindowHandle, role: accesskit::Role) -> usize {
    let tree = harness.tree(window);
    all_nodes(&tree)
        .iter()
        .filter(|node| node.role() == role)
        .count()
}

fn code(index: usize) -> String {
    format!("c{index:04}")
}

struct LongSelectView {
    value: SharedString,
}

impl Render for LongSelectView {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        div().size_full().child(
            Select::new(
                "code",
                "Code",
                (0..2000).map(|index| SelectOption::new(code(index), code(index))),
            )
            .value(self.value.clone())
            .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                this.value = value.clone();
                cx.notify();
            })),
        )
    }
}

/// Every fifth entry is a separator, and the item after each is disabled.
struct LongMenuView {
    chosen: Option<usize>,
}

impl Render for LongMenuView {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let mut menu = Menu::new("codes", "Codes").trigger(button("open", "Open codes"));
        for index in 0..2000 {
            menu = if index % 5 == 0 {
                menu.separator()
            } else {
                menu.item(
                    MenuItem::new(code(index))
                        .disabled(index % 5 == 1)
                        .on_select(cx.listener(move |this, _, _, cx| {
                            this.chosen = Some(index);
                            cx.notify();
                        })),
                )
            };
        }
        div().size_full().child(menu)
    }
}

struct LongComboboxView {
    value: Option<SharedString>,
}

impl Render for LongComboboxView {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        div().size_full().child(
            Combobox::new(
                "code",
                "Code",
                (0..2000).map(|index| SelectOption::new(code(index), code(index))),
            )
            .when_some(self.value.clone(), Combobox::value)
            .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                this.value = Some(value.clone());
                cx.notify();
            })),
        )
    }
}

struct LongTreeView;

impl Render for LongTreeView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let folders: Vec<acme_ui::TreeNode> = (0..40)
            .map(|folder| {
                let mut node =
                    acme_ui::TreeNode::new(format!("f{folder:02}"), format!("Folder {folder:02}"));
                node.children = (0..49)
                    .map(|file| {
                        acme_ui::TreeNode::new(
                            format!("f{folder:02}-{file:02}"),
                            format!("File {folder:02}.{file:02}"),
                        )
                    })
                    .collect();
                node
            })
            .collect();
        let open = folders.iter().map(|folder| folder.id.clone()).collect();
        div()
            .size_full()
            .flex()
            .flex_col()
            .child(acme_ui::TreeView::new("files", "Files", folders).expanded(open))
    }
}

struct LongTableView {
    kept: Option<TableData<usize>>,
}

impl Render for LongTableView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let columns = [
            TableColumn::new("code", "Code"),
            TableColumn::new("note", "Note"),
        ];
        let table = Table::new("codes", "Codes", columns);
        div()
            .id("page")
            .size_full()
            .overflow_y_scroll()
            .child(match &self.kept {
                Some(kept) => table.rows(kept),
                None => table.rows(
                    (0..1000)
                        .map(|index| TableRow::new(code(index), [code(index), "Ready".into()])),
                ),
            })
    }
}

struct LongSidebarView;

impl Render for LongSidebarView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let sections = (0..30).map(|section| {
            SidebarSection::new((0..20).map(move |place| {
                let index = section * 20 + place;
                SidebarItem::new(code(index), code(index), tokens::Icon::House)
            }))
            .title(format!("Section {section:02}"))
        });
        div()
            .size_full()
            .child(Sidebar::new("places", "Places", sections).value(code(3)))
    }
}

struct LongFilesView;

impl Render for LongFilesView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div().id("page").size_full().overflow_y_scroll().child(
            FileUpload::new("files", "Attachments").files(
                (0..600).map(|index| UploadFile::new(format!("{}.pdf", code(index))).size(2048)),
            ),
        )
    }
}

/// A menu of `count` entries, the 400th with a long label.
struct WideMenuView {
    count: usize,
    label: SharedString,
}

impl Render for WideMenuView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let menu = (0..self.count).fold(
            Menu::new("codes", "Codes").trigger(button("open", "Open codes")),
            |menu, index| {
                let label = if index == 400 {
                    self.label.clone()
                } else {
                    code(index).into()
                };
                menu.item(MenuItem::new(label).shortcut("⌘K"))
            },
        );
        div().size_full().child(menu)
    }
}

/// Opens a [`WideMenuView`] and says from where to where its surface goes, across the window, in
/// points.
fn menu_edges(harness: &mut Harness, count: usize, label: &str) -> (f64, f64) {
    let label = SharedString::from(label.to_owned());
    let (window, _) = harness.open(|_, cx| cx.new(|_| WideMenuView { count, label }));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    harness.dispatch_key(window, "enter");
    harness.settle(window, 3);
    let scale = harness
        .cx
        .update_window(window, |_, window, _| f64::from(window.scale_factor()))
        .expect("window is open");
    let edges = {
        let tree = harness.tree(window);
        all_nodes(&tree)
            .into_iter()
            .find(|node| node.role() == accesskit::Role::Menu)
            .and_then(|node| node.bounding_box())
            .map(|bounds| (bounds.x0 / scale, bounds.x1 / scale))
            .expect("the menu has bounds")
    };
    harness.close(window);
    edges
}

/// A long menu is as wide as its longest row, drawn or not, and stays inside the window.
fn check_long_menu_width(harness: &mut Harness) {
    let label = "Move the selected invoices to another workspace";
    // Under the limit every row is drawn, and gives the menu its width.
    let (left, right) = menu_edges(harness, 450, label);
    let drawn = right - left;
    let (left, right) = menu_edges(harness, 600, label);
    assert!(
        (right - left - drawn).abs() <= 2.0,
        "a long menu is {} wide, and one that draws every row {drawn}",
        right - left
    );
    let (left, right) = menu_edges(harness, 600, &label.repeat(8));
    assert!(
        left >= 0.0 && right <= f64::from(WIDTH),
        "a menu from {left} to {right} leaves the window"
    );
}

fn check_long_menu(harness: &mut Harness) {
    let (window, view) = harness.open(|_, cx| cx.new(|_| LongMenuView { chosen: None }));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    harness.dispatch_key(window, "enter");
    harness.settle(window, 3);
    let items = count_of(harness, window, accesskit::Role::MenuItem);
    // A window's height would hold more: the surface is as high as a select's list.
    assert!(
        (1..25).contains(&items),
        "a menu of 2000 entries draws the rows in view, not {items}"
    );
    assert_eq!(
        focused_label(harness, window).as_deref(),
        Some("c0002"),
        "a long menu opens with the focus on the first item that can be chosen"
    );
    // The keys go over the disabled items and the separators, and reach a row not drawn.
    for (key, reached) in [
        ("down", "c0003"),
        ("down", "c0004"),
        ("down", "c0007"),
        ("up", "c0004"),
        ("end", "c1999"),
        ("home", "c0002"),
    ] {
        harness.dispatch_key(window, key);
        assert_eq!(
            focused_label(harness, window).as_deref(),
            Some(reached),
            "after {key}"
        );
    }
    // Typing finds the first item that can be chosen: c0730 is a separator, c0731 disabled.
    for key in ["c", "0", "7", "3"] {
        harness.dispatch_key(window, key);
    }
    assert_eq!(focused_label(harness, window).as_deref(), Some("c0732"));
    {
        let tree = harness.tree(window);
        let item = tree.state().focus().expect("an item has the focus");
        // Four of every five entries are items.
        assert_eq!(item.data().position_in_set(), Some(730 / 5 * 4 + 2));
        assert_eq!(item.data().size_of_set(), Some(1600));
        // Scrolled into view, inside the surface.
        let row = item.bounding_box().expect("the item has bounds");
        let menu = all_nodes(&tree)
            .into_iter()
            .find(|node| node.role() == accesskit::Role::Menu)
            .and_then(|node| node.bounding_box())
            .expect("the menu has bounds");
        assert!(
            menu.y0 <= row.y0 && row.y1 <= menu.y1,
            "{row:?} is outside {menu:?}"
        );
    }
    harness.dispatch_key_press(window, "enter");
    harness.settle(window, 2);
    assert_eq!(
        harness.cx.read(|cx| view.read(cx).chosen),
        Some(732),
        "Enter chooses the item the keys reached"
    );
    assert_eq!(
        count_of(harness, window, accesskit::Role::MenuItem),
        0,
        "choosing an item closes the menu"
    );
    harness.close(window);
}

/// A list of hundreds of rows draws those in view, and the keys, a search by typing and
/// assistive technology still reach every row.
fn check_long_lists(harness: &mut Harness) {
    // 1. Select: the list opens on the chosen option, far down, and says where each row is.
    let (window, view) = harness.open(|_, cx| {
        cx.new(|_| LongSelectView {
            value: code(1200).into(),
        })
    });
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    harness.dispatch_key(window, "enter");
    harness.settle(window, 3);
    let options = count_of(harness, window, accesskit::Role::ListBoxOption);
    assert!(
        (1..ROWS_IN_VIEW).contains(&options),
        "a select of 2000 options draws the rows in view, not {options}"
    );
    assert_eq!(
        focused_label(harness, window).as_deref(),
        Some("c1200"),
        "a long select opens with the focus on the chosen option"
    );
    {
        let tree = harness.tree(window);
        let chosen = tree.state().focus().expect("an option has the focus");
        assert_eq!(chosen.data().position_in_set(), Some(1201));
        assert_eq!(chosen.data().size_of_set(), Some(2000));
    }
    // The keys work on the options, and reach a row that was not drawn.
    harness.dispatch_key(window, "end");
    assert_eq!(focused_label(harness, window).as_deref(), Some("c1999"));
    harness.dispatch_key(window, "home");
    assert_eq!(focused_label(harness, window).as_deref(), Some("c0000"));
    harness.dispatch_key(window, "down");
    assert_eq!(focused_label(harness, window).as_deref(), Some("c0001"));
    // So does a search by typing.
    for key in ["c", "0", "7", "3"] {
        harness.dispatch_key(window, key);
    }
    assert_eq!(focused_label(harness, window).as_deref(), Some("c0730"));
    harness.dispatch_key_press(window, "enter");
    harness.settle(window, 2);
    let value = harness.cx.read(|cx| view.read(cx).value.clone());
    assert_eq!(
        value.as_ref(),
        "c0730",
        "Enter chooses the option the keys reached"
    );
    harness.close(window);

    // The same of a menu, where the separators and the disabled items are no stops.
    check_long_menu(harness);
    check_long_menu_width(harness);

    // 2. Combobox: the highlight walks past the rows first drawn, and a search that finds
    // hundreds of options still draws the rows in view.
    let (window, view) = harness.open(|_, cx| cx.new(|_| LongComboboxView { value: None }));
    harness.settle(window, 3);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    harness.dispatch_key(window, "down");
    let options = count_of(harness, window, accesskit::Role::ListBoxOption);
    assert!(
        (1..ROWS_IN_VIEW).contains(&options),
        "a combobox of 2000 options draws the rows in view, not {options}"
    );
    for _ in 0..40 {
        harness.dispatch_key(window, "down");
    }
    harness.dispatch_key(window, "enter");
    harness.settle(window, 2);
    let value = harness.cx.read(|cx| view.read(cx).value.clone());
    assert_eq!(
        value.as_deref(),
        Some("c0039"),
        "the highlight moves on through rows that were not drawn when the list opened"
    );
    harness.close(window);

    // 3. TreeView: End goes to the last of two thousand rows, and Home back.
    let (window, _) = harness.open(|_, cx| cx.new(|_| LongTreeView));
    harness.settle(window, 3);
    let rows = count_of(harness, window, accesskit::Role::TreeItem);
    assert!(
        (1..ROWS_IN_VIEW).contains(&rows),
        "a tree of 2000 rows draws the rows in view, not {rows}"
    );
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 2);
    assert_eq!(focused_label(harness, window).as_deref(), Some("Folder 00"));
    harness.dispatch_key(window, "end");
    assert_eq!(
        focused_label(harness, window).as_deref(),
        Some("File 39.48")
    );
    harness.dispatch_key(window, "up");
    assert_eq!(
        focused_label(harness, window).as_deref(),
        Some("File 39.47")
    );
    // A row keeps its place among its own: the 48th of the 49 files of its folder.
    {
        let tree = harness.tree(window);
        let row = tree.state().focus().expect("a row has the focus");
        assert_eq!(row.data().position_in_set(), Some(48));
        assert_eq!(row.data().size_of_set(), Some(49));
    }
    harness.dispatch_key(window, "home");
    assert_eq!(focused_label(harness, window).as_deref(), Some("Folder 00"));
    harness.close(window);

    // 4. Table: the rows given, and the same rows kept in a `TableData`.
    let kept = TableData::new(
        |index: &usize| code(*index).into(),
        |index: &usize| [code(*index), "Ready".to_owned()],
    );
    kept.extend(0..1000);
    kept.sort_by(|a, b| b.cmp(a));
    for (kept, first) in [(None, "c0000"), (Some(kept.clone()), "c0999")] {
        let (window, _) = harness.open(|_, cx| cx.new(|_| LongTableView { kept }));
        harness.settle(window, 3);
        let tree = harness.tree(window);
        let nodes = all_nodes(&tree);
        let table = nodes
            .iter()
            .find(|node| node.role() == accesskit::Role::Table)
            .expect("the table is drawn");
        assert_eq!(
            table.data().row_count(),
            Some(1001),
            "a long table counts every row, drawn or not"
        );
        // The headers' row, and the rows in view.
        let rows = nodes
            .iter()
            .filter(|node| node.role() == accesskit::Role::Row)
            .count();
        assert!(
            (2..ROWS_IN_VIEW).contains(&rows),
            "a table of 1000 rows draws the rows in view, not {rows}"
        );
        assert!(
            nodes.iter().any(|node| node.role() == accesskit::Role::Cell
                && node.label().as_deref() == Some(first)
                && node.data().row_index() == Some(2)),
            "the first row under the headers is {first}"
        );
        harness.close(window);
    }
    // A change far past the rows drawn leaves the table as it is; one among them does not.
    assert!(!kept.stale(), "the table drew these rows");
    kept.upsert(3);
    assert!(!kept.stale(), "row c0003 is the 997th of the order");
    kept.remove(&"c0998".into());
    assert!(kept.stale(), "row c0998 was the second drawn");

    // 5. Sidebar and FileUpload.
    let (window, _) = harness.open(|_, cx| cx.new(|_| LongSidebarView));
    harness.settle(window, 3);
    let tree = harness.tree(window);
    let nodes = all_nodes(&tree);
    assert!(
        nodes
            .iter()
            .any(|node| node.label().as_deref() == Some("c0000")),
        "the first place of a long sidebar is drawn"
    );
    assert!(
        !nodes
            .iter()
            .any(|node| node.label().as_deref() == Some("c0599")),
        "the last of 600 places is not drawn before the sidebar is scrolled to it"
    );
    assert!(
        nodes
            .iter()
            .any(|node| node.role() == accesskit::Role::Heading
                && node.label().as_deref() == Some("Section 00")),
        "a long sidebar keeps its sections' titles"
    );
    harness.close(window);

    let (window, _) = harness.open(|_, cx| cx.new(|_| LongFilesView));
    harness.settle(window, 3);
    let files = count_of(harness, window, accesskit::Role::ListItem);
    assert!(
        (1..ROWS_IN_VIEW).contains(&files),
        "a list of 600 files draws those in view, not {files}"
    );
    harness.close(window);
}

/// Verifies that `accesskit::Action::Click` invokes `acme_ui::Button`'s click handler even when
/// scrolled far outside the visible viewport, while respecting `disabled` and `loading`.
fn check_a11y_button_click_action(harness: &mut Harness) {
    struct OffscreenButtonsView {
        enabled: usize,
        disabled: usize,
        loading: usize,
    }

    impl Render for OffscreenButtonsView {
        fn render(&mut self, _window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
            div()
                .id("offscreen-scroll")
                .size_full()
                .overflow_y_scroll()
                .child(div().h(px(4000.0)))
                .child(
                    button("offscreen-enabled", "Offscreen save").on_click(cx.listener(
                        |this, _, _, cx| {
                            this.enabled += 1;
                            cx.notify();
                        },
                    )),
                )
                .child(
                    button("offscreen-disabled", "Offscreen disabled")
                        .disabled(true)
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.disabled += 1;
                            cx.notify();
                        })),
                )
                .child(
                    button("offscreen-loading", "Offscreen loading")
                        .loading(true)
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.loading += 1;
                            cx.notify();
                        })),
                )
        }
    }

    let (window, view) = harness.open(|_, cx| {
        cx.new(|_| OffscreenButtonsView {
            enabled: 0,
            disabled: 0,
            loading: 0,
        })
    });
    harness.settle(window, 3);

    let (enabled_id, disabled_id, loading_id) = {
        let tree = harness.tree(window);
        let nodes = all_nodes(&tree);
        let find = |label: &str| {
            nodes
                .iter()
                .find(|node| {
                    node.role() == accesskit::Role::Button && node.label().as_deref() == Some(label)
                })
                .map_or_else(|| panic!("missing button {label}"), |node| node.locate().0)
        };
        (
            find("Offscreen save"),
            find("Offscreen disabled"),
            find("Offscreen loading"),
        )
    };

    harness.dispatch_a11y_action(window, accesskit::Action::Click, enabled_id);
    harness.dispatch_a11y_action(window, accesskit::Action::Click, disabled_id);
    harness.dispatch_a11y_action(window, accesskit::Action::Click, loading_id);

    let (enabled_clicks, disabled_clicks, loading_clicks) = harness.cx.update(|cx| {
        let state = view.read(cx);
        (state.enabled, state.disabled, state.loading)
    });
    assert_eq!(
        enabled_clicks, 1,
        "AccessKit Click must invoke an off-screen enabled button"
    );
    assert_eq!(
        disabled_clicks, 0,
        "AccessKit Click must not invoke a disabled button"
    );
    assert_eq!(
        loading_clicks, 0,
        "AccessKit Click must not invoke a loading button"
    );
    harness.close(window);
}

type Part = (&'static str, fn(&mut Harness));

/// The parts of the check, in the order they run.
const PARTS: &[Part] = &[
    ("preview", check_full_preview),
    ("overlays", check_preview_overlays),
    ("keyboard", check_keyboard_and_live_behaviors),
    ("actions", check_a11y_button_click_action),
    ("hover-card", check_hover_card),
    ("tree", check_tree_keyboard),
    ("panes", check_three_panes),
    ("color-picker", check_color_picker),
    ("long-lists", check_long_lists),
    ("ai", ai::check),
    ("charts", charts::check),
    ("choices", choices::check),
    ("feedback", feedback::check),
    ("fields", fields::check),
    ("layout", layout::check),
    ("submenus", submenus::check),
    ("table", table::check),
];

/// Runs every part, or those named after `--`: `cargo test --test accesskit -- table`.
fn main() {
    let named: Vec<String> = std::env::args()
        .skip(1)
        .filter(|arg| !arg.starts_with('-'))
        .collect();
    let mut harness = Harness::new();
    for (name, check) in PARTS {
        if named.is_empty() || named.iter().any(|part| part == name) {
            check(&mut harness);
        }
    }
    println!("GPUI AccessKit tree verification passed.");
}

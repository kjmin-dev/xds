import { useMemo, useState } from "react";
import {
  ACCENT_STEPS,
  type CustomVariantConfig,
  DEFAULT_THEME_CONFIG,
  NEUTRAL_STEPS,
  type RadiusPreset,
  type SemanticModeColors,
  THEME_PRESETS,
  type ThemeConfig,
  buildThemeJson,
  buildVariantsJson,
  contrastRatio,
  evaluateCustomVariant,
  evaluateThemeContrast,
  generateThemeRamps,
  radiusValues,
  resolveSemanticTheme,
} from "./theme-engine.ts";
import "./theme-playground.css";

type Locale = "en" | "ko";
type ExportTab = "theme" | "variants" | "cli";

const COPY = {
  en: {
    themeSection: "1. Custom Theme Generator (OKLCH Luminance-Matched)",
    themeName: "Theme name",
    accentHue: "Accent hue",
    accentChroma: "Accent chroma",
    neutralHue: "Neutral hue",
    neutralChroma: "Neutral chroma",
    radius: "Corner radius",
    radiusSharp: "Sharp",
    radiusDefault: "Default",
    radiusRound: "Round",
    accentRamp: "Accent ramp",
    neutralRamp: "Neutral ramp",
    previewSection: "2. Live Light & Dark Preview",
    lightMode: "Light mode",
    darkMode: "Dark mode",
    variantSection: "3. Custom Visual Variant WCAG Simulator",
    component: "Component",
    variantName: "Variant / tone name",
    lightBg: "Light background",
    lightFg: "Light foreground",
    darkBg: "Dark background",
    darkFg: "Dark foreground",
    contrastSection: "4. Live WCAG 2.2 Contrast Matrix",
    pair: "Pairing",
    min: "Min",
    light: "Light",
    dark: "Dark",
    customVariantPair: "Custom variant foreground / background",
    exportSection: "5. Export & CLI Commands",
    copy: "Copy",
    copied: "Copied",
    pass: "PASS",
    fail: "FAIL",
  },
  ko: {
    themeSection: "1. 커스텀 테마 생성기 (OKLCH 휘도 매칭)",
    themeName: "테마 이름",
    accentHue: "강조 색상 (Hue)",
    accentChroma: "강조 채도 (Chroma)",
    neutralHue: "중립 색상 (Hue)",
    neutralChroma: "중립 채도 (Chroma)",
    radius: "모서리 둥글기",
    radiusSharp: "각짐 (Sharp)",
    radiusDefault: "기본 (Default)",
    radiusRound: "둥글게 (Round)",
    accentRamp: "Accent 램프",
    neutralRamp: "Neutral 램프",
    previewSection: "2. 실시간 라이트 / 다크 프리뷰",
    lightMode: "라이트 모드",
    darkMode: "다크 모드",
    variantSection: "3. 커스텀 Visual Variant WCAG 대비 시뮬레이터",
    component: "컴포넌트",
    variantName: "변형 / 톤 이름",
    lightBg: "라이트 배경",
    lightFg: "라이트 전경(텍스트)",
    darkBg: "다크 배경",
    darkFg: "다크 전경(텍스트)",
    contrastSection: "4. 실시간 WCAG 2.2 대비 검증표",
    pair: "색상 조합",
    min: "기준",
    light: "라이트",
    dark: "다크",
    customVariantPair: "커스텀 변형 전경 / 배경",
    exportSection: "5. 내보내기 및 CLI 명령",
    copy: "복사",
    copied: "복사됨",
    pass: "통과",
    fail: "미달",
  },
} as const;

function readableLabelColor(bgHex: string): string {
  return contrastRatio("#ffffff", bgHex) >= contrastRatio("#18181c", bgHex) ? "#ffffff" : "#18181c";
}

function ModePreview({
  title,
  colors,
  radii,
  variant,
  isDark,
}: {
  title: string;
  colors: SemanticModeColors;
  radii: { sm: number; md: number; lg: number; xl: number };
  variant: CustomVariantConfig;
  isDark: boolean;
}) {
  const customBg = isDark ? variant.darkBg : variant.lightBg;
  const customFg = isDark ? variant.darkFg : variant.lightFg;
  return (
    <div
      className="xds-pg__stage"
      style={{
        background: colors.backgroundBase,
        color: colors.textPrimary,
        borderColor: colors.borderDefault,
        borderRadius: `${radii.lg}px`,
      }}
    >
      <div className="xds-pg__header">
        <strong style={{ fontSize: "0.875rem" }}>{title}</strong>
        <span
          className="xds-pg__badge"
          style={{ background: colors.accentSubtle, color: colors.textAccent }}
        >
          {colors.accentDefault}
        </span>
      </div>
      <div
        className="xds-pg__stage-card"
        style={{
          background: colors.backgroundSurface,
          borderColor: colors.borderDefault,
          borderRadius: `${radii.lg}px`,
        }}
      >
        <div>
          <div style={{ fontWeight: 600, fontSize: "0.95rem" }}>Design tokens in action</div>
          <div style={{ color: colors.textSecondary, fontSize: "0.82rem", marginTop: "0.15rem" }}>
            Secondary text stays ≥ 4.5:1 across every hue.
          </div>
        </div>
        <div className="xds-pg__row">
          <span
            className="xds-pg__btn"
            style={{
              background: colors.accentDefault,
              color: colors.textOnAccent,
              borderRadius: `${radii.md}px`,
            }}
          >
            Primary
          </span>
          <span
            className="xds-pg__btn"
            style={{
              background: colors.controlDefault,
              color: colors.textPrimary,
              borderColor: colors.borderDefault,
              borderRadius: `${radii.md}px`,
            }}
          >
            Secondary
          </span>
          <span
            className="xds-pg__btn"
            style={{
              background: customBg,
              color: customFg,
              borderRadius: `${radii.md}px`,
            }}
          >
            {variant.name || "custom"} ({variant.component})
          </span>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0.45rem 0.65rem",
            borderRadius: `${radii.md}px`,
            border: `1px solid ${colors.borderStrong}`,
            outline: `2px solid ${colors.borderFocus}`,
            outlineOffset: "1px",
            fontSize: "0.8125rem",
            color: colors.textTertiary,
          }}
        >
          <span>Placeholder with focus ring</span>
          <span style={{ color: colors.textAccent, fontWeight: 500 }}>Link →</span>
        </div>
      </div>
    </div>
  );
}

export function ThemePlayground({ locale = "en" }: { locale?: Locale }) {
  const t = COPY[locale];
  const [config, setConfig] = useState<ThemeConfig>(DEFAULT_THEME_CONFIG);
  const [variant, setVariant] = useState<CustomVariantConfig>({
    component: "Button",
    name: "promotion",
    lightBg: "#b45309",
    lightFg: "#ffffff",
    darkBg: "#fbbf24",
    darkFg: "#18181c",
  });
  const [exportTab, setExportTab] = useState<ExportTab>("theme");
  const [copied, setCopied] = useState(false);

  const ramps = useMemo(() => generateThemeRamps(config), [config]);
  const semantic = useMemo(() => resolveSemanticTheme(ramps), [ramps]);
  const contrastChecks = useMemo(() => evaluateThemeContrast(semantic), [semantic]);
  const variantContrast = useMemo(() => evaluateCustomVariant(variant), [variant]);
  const radii = useMemo(() => radiusValues(config.radiusPreset), [config.radiusPreset]);

  const themeJson = useMemo(() => buildThemeJson(config, ramps), [config, ramps]);
  const variantsJson = useMemo(() => buildVariantsJson(variant), [variant]);
  const cliSnippet = useMemo(() => {
    const slug = config.name || "brand";
    return [
      `# 1. Validate & export your custom theme`,
      `npx @xds/cli check-theme ${slug}.json`,
      `npx @xds/cli export-theme ${slug}.json --name ${slug} --format css --out src/${slug}.css`,
      ``,
      `# 2. Scaffold or validate visual variants`,
      `npx @xds/cli init-variants --yes`,
      `npx @xds/cli check-variants xds.variants.json --all-presets --strict`,
      `npx @xds/cli export-variants xds.variants.json --format web --out src/variants.ts`,
    ].join("\n");
  }, [config.name]);

  const activeExportText =
    exportTab === "theme" ? themeJson : exportTab === "variants" ? variantsJson : cliSnippet;

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(activeExportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div className="xds-pg not-content">
      {/* 1. Theme controls */}
      <section className="xds-pg__panel">
        <div className="xds-pg__header">
          <h3 className="xds-pg__title">{t.themeSection}</h3>
          <div className="xds-pg__presets" role="group" aria-label="Theme presets">
            {THEME_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="xds-pg__pill"
                aria-pressed={config.name === preset.config.name}
                onClick={() => setConfig(preset.config)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="xds-pg__grid">
          <label className="xds-pg__field">
            <span className="xds-pg__label">{t.themeName}</span>
            <input
              type="text"
              className="xds-pg__input"
              value={config.name}
              onChange={(e) => setConfig({ ...config, name: e.target.value })}
            />
          </label>

          <label className="xds-pg__field">
            <span className="xds-pg__label">
              {t.accentHue} ({config.accentHue}°)
            </span>
            <input
              type="range"
              min={0}
              max={360}
              value={config.accentHue}
              onChange={(e) => setConfig({ ...config, accentHue: Number(e.target.value) })}
            />
          </label>

          <label className="xds-pg__field">
            <span className="xds-pg__label">
              {t.accentChroma} ({config.accentChroma.toFixed(2)})
            </span>
            <input
              type="range"
              min={0}
              max={1.4}
              step={0.05}
              value={config.accentChroma}
              onChange={(e) => setConfig({ ...config, accentChroma: Number(e.target.value) })}
            />
          </label>

          <label className="xds-pg__field">
            <span className="xds-pg__label">
              {t.neutralHue} ({config.neutralHue}°)
            </span>
            <input
              type="range"
              min={0}
              max={360}
              value={config.neutralHue}
              onChange={(e) => setConfig({ ...config, neutralHue: Number(e.target.value) })}
            />
          </label>

          <label className="xds-pg__field">
            <span className="xds-pg__label">
              {t.neutralChroma} ({config.neutralChroma.toFixed(2)})
            </span>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={config.neutralChroma}
              onChange={(e) => setConfig({ ...config, neutralChroma: Number(e.target.value) })}
            />
          </label>

          <label className="xds-pg__field">
            <span className="xds-pg__label">{t.radius}</span>
            <select
              className="xds-pg__select"
              value={config.radiusPreset}
              onChange={(e) =>
                setConfig({ ...config, radiusPreset: e.target.value as RadiusPreset })
              }
            >
              <option value="sharp">{t.radiusSharp}</option>
              <option value="default">{t.radiusDefault}</option>
              <option value="round">{t.radiusRound}</option>
            </select>
          </label>
        </div>

        <div className="xds-pg__ramps">
          <div className="xds-pg__label">{t.accentRamp}</div>
          <div className="xds-pg__ramp-strip">
            {ACCENT_STEPS.map((step) => {
              const hex = ramps.accent[step]?.hex ?? "#000000";
              return (
                <div
                  key={step}
                  className="xds-pg__swatch"
                  title={`${step}: ${hex}`}
                  style={{ background: hex, color: readableLabelColor(hex) }}
                >
                  {step}
                </div>
              );
            })}
          </div>
          <div className="xds-pg__label">{t.neutralRamp}</div>
          <div className="xds-pg__ramp-strip">
            {NEUTRAL_STEPS.map((step) => {
              const hex = ramps.neutral[step]?.hex ?? "#000000";
              return (
                <div
                  key={step}
                  className="xds-pg__swatch"
                  title={`${step}: ${hex}`}
                  style={{ background: hex, color: readableLabelColor(hex) }}
                >
                  {step}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Live Light & Dark previews */}
      <section className="xds-pg__panel">
        <h3 className="xds-pg__title">{t.previewSection}</h3>
        <div className="xds-pg__previews">
          <ModePreview
            title={t.lightMode}
            colors={semantic.light}
            radii={radii}
            variant={variant}
            isDark={false}
          />
          <ModePreview
            title={t.darkMode}
            colors={semantic.dark}
            radii={radii}
            variant={variant}
            isDark={true}
          />
        </div>
      </section>

      {/* 3. Custom Visual Variant Simulator */}
      <section className="xds-pg__panel">
        <h3 className="xds-pg__title">{t.variantSection}</h3>
        <div className="xds-pg__grid">
          <label className="xds-pg__field">
            <span className="xds-pg__label">{t.component}</span>
            <select
              className="xds-pg__select"
              value={variant.component}
              onChange={(e) =>
                setVariant({
                  ...variant,
                  component: e.target.value as CustomVariantConfig["component"],
                })
              }
            >
              <option value="Button">Button</option>
              <option value="Badge">Badge</option>
              <option value="Banner">Banner</option>
              <option value="Card">Card</option>
              <option value="Chip">Chip</option>
            </select>
          </label>

          <label className="xds-pg__field">
            <span className="xds-pg__label">{t.variantName}</span>
            <input
              type="text"
              className="xds-pg__input"
              value={variant.name}
              onChange={(e) => setVariant({ ...variant, name: e.target.value })}
            />
          </label>

          <label className="xds-pg__field">
            <span className="xds-pg__label">{t.lightBg}</span>
            <div className="xds-pg__color-row">
              <input
                type="color"
                className="xds-pg__color-picker"
                value={variant.lightBg}
                onChange={(e) => setVariant({ ...variant, lightBg: e.target.value })}
              />
              <input
                type="text"
                className="xds-pg__input"
                value={variant.lightBg}
                onChange={(e) => setVariant({ ...variant, lightBg: e.target.value })}
              />
            </div>
          </label>

          <label className="xds-pg__field">
            <span className="xds-pg__label">{t.lightFg}</span>
            <div className="xds-pg__color-row">
              <input
                type="color"
                className="xds-pg__color-picker"
                value={variant.lightFg}
                onChange={(e) => setVariant({ ...variant, lightFg: e.target.value })}
              />
              <input
                type="text"
                className="xds-pg__input"
                value={variant.lightFg}
                onChange={(e) => setVariant({ ...variant, lightFg: e.target.value })}
              />
            </div>
          </label>

          <label className="xds-pg__field">
            <span className="xds-pg__label">{t.darkBg}</span>
            <div className="xds-pg__color-row">
              <input
                type="color"
                className="xds-pg__color-picker"
                value={variant.darkBg}
                onChange={(e) => setVariant({ ...variant, darkBg: e.target.value })}
              />
              <input
                type="text"
                className="xds-pg__input"
                value={variant.darkBg}
                onChange={(e) => setVariant({ ...variant, darkBg: e.target.value })}
              />
            </div>
          </label>

          <label className="xds-pg__field">
            <span className="xds-pg__label">{t.darkFg}</span>
            <div className="xds-pg__color-row">
              <input
                type="color"
                className="xds-pg__color-picker"
                value={variant.darkFg}
                onChange={(e) => setVariant({ ...variant, darkFg: e.target.value })}
              />
              <input
                type="text"
                className="xds-pg__input"
                value={variant.darkFg}
                onChange={(e) => setVariant({ ...variant, darkFg: e.target.value })}
              />
            </div>
          </label>
        </div>
      </section>

      {/* 4. WCAG 2.2 Contrast Matrix */}
      <section className="xds-pg__panel">
        <h3 className="xds-pg__title">{t.contrastSection}</h3>
        <table className="xds-pg__table">
          <thead>
            <tr>
              <th>{t.pair}</th>
              <th>{t.min}</th>
              <th>{t.light}</th>
              <th>{t.dark}</th>
            </tr>
          </thead>
          <tbody>
            {contrastChecks.map((row) => (
              <tr key={row.id}>
                <td>{locale === "ko" ? row.labelKo : row.label}</td>
                <td>{row.minRatio.toFixed(1)}:1</td>
                <td>
                  <span
                    className={`xds-pg__status ${row.lightPass ? "xds-pg__status--pass" : "xds-pg__status--fail"}`}
                  >
                    {row.lightRatio.toFixed(2)}:1 {row.lightPass ? t.pass : t.fail}
                  </span>
                </td>
                <td>
                  <span
                    className={`xds-pg__status ${row.darkPass ? "xds-pg__status--pass" : "xds-pg__status--fail"}`}
                  >
                    {row.darkRatio.toFixed(2)}:1 {row.darkPass ? t.pass : t.fail}
                  </span>
                </td>
              </tr>
            ))}
            <tr>
              <td>
                <strong>
                  {t.customVariantPair} ({variant.component}.{variant.name || "custom"})
                </strong>
              </td>
              <td>{variantContrast.minRatio.toFixed(1)}:1</td>
              <td>
                <span
                  className={`xds-pg__status ${variantContrast.lightPass ? "xds-pg__status--pass" : "xds-pg__status--fail"}`}
                >
                  {variantContrast.lightRatio.toFixed(2)}:1{" "}
                  {variantContrast.lightPass ? t.pass : t.fail}
                </span>
              </td>
              <td>
                <span
                  className={`xds-pg__status ${variantContrast.darkPass ? "xds-pg__status--pass" : "xds-pg__status--fail"}`}
                >
                  {variantContrast.darkRatio.toFixed(2)}:1{" "}
                  {variantContrast.darkPass ? t.pass : t.fail}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* 5. Export panel */}
      <section className="xds-pg__panel">
        <div className="xds-pg__header">
          <h3 className="xds-pg__title">{t.exportSection}</h3>
          <div className="xds-pg__presets">
            <button
              type="button"
              className="xds-pg__pill"
              aria-pressed={exportTab === "theme"}
              onClick={() => setExportTab("theme")}
            >
              {config.name || "brand"}.json
            </button>
            <button
              type="button"
              className="xds-pg__pill"
              aria-pressed={exportTab === "variants"}
              onClick={() => setExportTab("variants")}
            >
              xds.variants.json
            </button>
            <button
              type="button"
              className="xds-pg__pill"
              aria-pressed={exportTab === "cli"}
              onClick={() => setExportTab("cli")}
            >
              CLI
            </button>
            <button type="button" className="xds-pg__pill" onClick={handleCopy}>
              {copied ? t.copied : t.copy}
            </button>
          </div>
        </div>
        <pre className="xds-pg__code">
          <code>{activeExportText}</code>
        </pre>
      </section>
    </div>
  );
}

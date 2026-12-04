import assert from "node:assert/strict";
import { test } from "node:test";
import { demoFrame, isEnglishDoc, plainMarkdown } from "../scripts/plain-markdown.ts";

const empty = {
  captures: {},
  platforms: { clients: [], components: [] },
};

test("isEnglishDoc excludes both the Korean index and nested Korean pages", () => {
  assert.equal(isEnglishDoc("index"), true);
  assert.equal(isEnglishDoc("getting-started"), true);
  assert.equal(isEnglishDoc("libraries/a2ui-react"), true);
  assert.equal(isEnglishDoc("ko"), false);
  assert.equal(isEnglishDoc("ko/getting-started"), false);
});

test("plainMarkdown strips guide demo iframes and turns Starlight cards into headings", () => {
  const guideBody = [
    "## The recorded cases",
    "",
    "Ten cases replay streams.",
    "",
    demoFrame("<!-- demo: a2ui -->", "a2ui"),
    "",
    "`<Preview />` replays one case.",
  ].join("\n");
  assert.equal(
    plainMarkdown(guideBody, empty),
    "## The recorded cases\n\nTen cases replay streams.\n\n`<Preview />` replays one case.",
  );

  const splashBody = [
    'import { Card, CardGrid } from "@astrojs/starlight/components";',
    'import Demo from "../../components/Demo.astro";',
    "",
    '<Demo name="button" title="Button examples" />',
    "",
    "<CardGrid>",
    '  <Card title="Eight clients" icon="laptop">',
    "    One contract across platforms.",
    "  </Card>",
    '  <Card title="Five themes" icon="star">',
    "    Contrast-checked presets.",
    "  </Card>",
    "</CardGrid>",
  ].join("\n");
  assert.equal(
    plainMarkdown(splashBody, empty),
    "## Eight clients\n\nOne contract across platforms.\n\n## Five themes\n\nContrast-checked presets.",
  );
});

test("plainMarkdown strips indented Demo frames inside PreviewTabs while keeping capture links", () => {
  const captures = {
    DatePicker: {
      initial: "live" as const,
      tabs: [
        {
          platform: "ios" as const,
          label: "iOS",
          captures: [
            {
              name: "datepicker",
              platform: "ios" as const,
              client: "React Native",
              source: "iOS Simulator",
              date: "2026-12-02",
              alt: "Calendar sheet",
              stale: false,
              stills: {
                light: { src: "/captures/datepicker/ios-light.webp", width: 390, height: 844 },
                dark: { src: "/captures/datepicker/ios-dark.webp", width: 390, height: 844 },
              },
            },
          ],
        },
      ],
    },
  };
  const body = [
    'import Demo from "../../components/Demo.astro";',
    'import PreviewTabs from "../../components/PreviewTabs.astro";',
    "",
    "One design system across stacks.",
    "",
    '<PreviewTabs name="DatePicker">',
    '  <Demo name="date-picker" title="DatePicker examples" />',
    "</PreviewTabs>",
  ].join("\n");
  assert.equal(
    plainMarkdown(body, { captures, platforms: empty.platforms }),
    "One design system across stacks.\n\nThe page also shows pictures of the real component, taken from the clients: iOS ([light](/captures/datepicker/ios-light.webp), [dark](/captures/datepicker/ios-dark.webp)).",
  );
});

test("plainMarkdown turns Starlight Tabs into plain Markdown subsections", () => {
  const body = [
    'import { TabItem, Tabs } from "@astrojs/starlight/components";',
    "",
    '<Tabs syncKey="cli-install">',
    '  <TabItem label="npm">',
    "    ```sh",
    "    npm install --global @xds/cli",
    "    ```",
    "  </TabItem>",
    '  <TabItem label="Installer script">',
    "    ```sh",
    "    curl -fsSL https://raw.githubusercontent.com/kjmin-dev/xds/main/install.sh | sh",
    "    ```",
    "  </TabItem>",
    "</Tabs>",
  ].join("\n");
  assert.equal(
    plainMarkdown(body, empty),
    [
      "### npm",
      "",
      "```sh",
      "npm install --global @xds/cli",
      "```",
      "",
      "### Installer script",
      "",
      "```sh",
      "curl -fsSL https://raw.githubusercontent.com/kjmin-dev/xds/main/install.sh | sh",
      "```",
    ].join("\n"),
  );
});

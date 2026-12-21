import { Sources } from "@acme/ui";

export function SourcesDemo() {
  return (
    <div style={{ maxWidth: 460 }}>
      <Sources
        label="Cited references"
        variant="list"
        items={[
          {
            id: "wcag",
            title: "WCAG 2.1 Contrast Guidelines",
            url: "https://www.w3.org/TR/WCAG21/",
            domain: "w3.org",
            snippet: "Minimum contrast ratio of 4.5:1 for normal text.",
          },
          {
            id: "dtcg",
            title: "Design Tokens Format Module",
            url: "https://tr.designtokens.org/format/",
            domain: "designtokens.org",
            snippet: "Standard JSON schema for design tokens.",
          },
        ]}
      />
    </div>
  );
}

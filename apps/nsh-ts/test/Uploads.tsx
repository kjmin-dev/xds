// Two files on their way: the first goes a step on with each second. By time and not by a
// press, which would take the focus with it. `App.test.tsx` opens it.

import { FileUpload, type UploadFile } from "@acme/ui-nsh";
import { mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";

const STEPS: Partial<UploadFile>[] = [
  {},
  { status: "uploading", progress: 0.25 },
  { status: "failed", error: "The connection was lost." },
  { status: "uploaded" },
];

function Uploads() {
  const step = signal(0);
  const left = signal("");
  setInterval(() => step.set(Math.min(step() + 1, STEPS.length - 1)), 1000);
  return (
    <View style={{ flex: 1, width: "100%" }}>
      <FileUpload
        label="Attachments"
        files={[
          { name: "notes.txt", size: 120, ...STEPS[step()] },
          { name: "photo.png", size: 240 },
        ]}
        onFilesChange={(event) => left.set(event.value.map((file) => file.name).join())}
      />
      <Text>{() => `Left ${left()}`}</Text>
    </View>
  );
}

mount(() => (
  <Window id="main" title="Uploads" defaultSize={{ width: 1100, height: 760 }}>
    {Uploads}
  </Window>
));

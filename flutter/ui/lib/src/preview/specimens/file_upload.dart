import '../../../acme_ui.dart';
import '../shared.dart';

class FileUploadSpecimen extends StatefulWidget {
  const FileUploadSpecimen({super.key});

  @override
  State<FileUploadSpecimen> createState() => _FileUploadSpecimenState();
}

class _FileUploadSpecimenState extends State<FileUploadSpecimen> {
  List<UploadFile> files = const [
    UploadFile(
      name: 'quarterly-report.pdf',
      size: 2457600,
      type: 'application/pdf',
    ),
    UploadFile(name: 'notes.txt', size: 4096, type: 'text/plain'),
  ];
  int _counter = 1;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    FileUpload(
      label: 'Attachments',
      files: files,
      multiple: true,
      maxFiles: 4,
      description: 'PDF or text files up to 10 MB.',
      onPick: () async => [
        UploadFile(
          name: 'document-${_counter++}.pdf',
          size: 512000,
          type: 'application/pdf',
        ),
      ],
      onChanged: (next) => setState(() => files = next),
    ),
    FileUpload(
      label: 'Receipt',
      files: const [],
      error: 'Attach at least one receipt.',
      onChanged: (_) {},
    ),
    FileUpload(
      label: 'Being sent',
      files: const [
        UploadFile(
          name: 'interview.mp4',
          size: 84934656,
          status: UploadStatus.uploading,
          progress: 0.6,
        ),
        UploadFile(
          name: 'notes.pdf',
          size: 184320,
          status: UploadStatus.uploaded,
        ),
        UploadFile(
          name: 'scan.tiff',
          size: 52428800,
          status: UploadStatus.failed,
          error: 'The connection was lost.',
        ),
      ],
      multiple: true,
      onChanged: (_) {},
    ),
    const FileUpload(
      label: 'Archived',
      files: [UploadFile(name: 'contract.pdf', size: 1048576)],
      disabled: true,
    ),
  ]);
}

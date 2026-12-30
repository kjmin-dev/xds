import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/widgets.dart' hide Icon;

import 'button.dart';
import 'fields.dart';
import 'icon.dart';
import 'indicators.dart' show ProgressBar;
import 'labels.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Where the upload of an [UploadFile] is.
enum UploadStatus { uploading, uploaded, failed }

/// A file chosen by [FileUpload].
@immutable
class UploadFile {
  const UploadFile({
    required this.name,
    this.size,
    this.type,
    this.uri,
    this.status,
    this.progress,
    this.error,
  });

  final String name;
  final int? size;
  final String? type;
  final String? uri;

  /// Where its upload is, which the app says as it sends the file: a bar shows under the name
  /// while it goes on, a check once it is there, and [error] where it failed. Without one the
  /// file is only chosen.
  final UploadStatus? status;

  /// How far its upload is, from 0 to 1. Without it the bar is one of unknown length.
  final double? progress;

  /// What went wrong with it, in place of the word for an error, while [status] is
  /// [UploadStatus.failed].
  final String? error;

  @override
  bool operator ==(Object other) =>
      other is UploadFile &&
      other.name == name &&
      other.size == size &&
      other.type == type &&
      other.uri == uri &&
      other.status == status &&
      other.progress == progress &&
      other.error == error;

  @override
  int get hashCode =>
      Object.hash(name, size, type, uri, status, progress, error);

  @override
  String toString() =>
      'UploadFile(name: $name, size: $size, type: $type, uri: $uri, '
      'status: ${status?.name}, progress: $progress, error: $error)';
}

/// Formats a byte count into a human-readable file size such as `1.5 KB` or `2.4 MB`.
String formatFileSize(int bytes) {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  var value = bytes.toDouble();
  var unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  if (unit == 0) return '$bytes B';
  final fixed = value >= 100
      ? value.round().toString()
      : value.toStringAsFixed(1).replaceFirst(RegExp(r'\.0$'), '');
  return '$fixed ${units[unit]}';
}

String? _mimeFromName(String name) {
  final dot = name.lastIndexOf('.');
  if (dot <= 0 || dot == name.length - 1) return null;
  return switch (name.substring(dot + 1).toLowerCase()) {
    'png' => 'image/png',
    'jpg' || 'jpeg' => 'image/jpeg',
    'gif' => 'image/gif',
    'webp' => 'image/webp',
    'svg' => 'image/svg+xml',
    'bmp' => 'image/bmp',
    'ico' => 'image/x-icon',
    'avif' => 'image/avif',
    'heic' => 'image/heic',
    'heif' => 'image/heif',
    'tif' || 'tiff' => 'image/tiff',
    'pdf' => 'application/pdf',
    'txt' => 'text/plain',
    'csv' => 'text/csv',
    'md' => 'text/markdown',
    'html' || 'htm' => 'text/html',
    'css' => 'text/css',
    'js' => 'text/javascript',
    'json' => 'application/json',
    'xml' => 'application/xml',
    'zip' => 'application/zip',
    'gz' => 'application/gzip',
    'tar' => 'application/x-tar',
    'mp4' => 'video/mp4',
    'mov' => 'video/quicktime',
    'webm' => 'video/webm',
    'mkv' => 'video/x-matroska',
    'avi' => 'video/x-msvideo',
    'mp3' => 'audio/mpeg',
    'wav' => 'audio/wav',
    'ogg' => 'audio/ogg',
    'm4a' => 'audio/mp4',
    'flac' => 'audio/flac',
    'aac' => 'audio/aac',
    'doc' => 'application/msword',
    'docx' =>
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'xls' => 'application/vnd.ms-excel',
    'xlsx' =>
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'ppt' => 'application/vnd.ms-powerpoint',
    'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    _ => null,
  };
}

bool _matchesAccept(UploadFile file, String? accept) {
  if (accept == null || accept.trim().isEmpty) return true;
  final tokens = [
    for (final raw in accept.split(','))
      if (raw.trim().isNotEmpty) raw.trim().toLowerCase(),
  ];
  if (tokens.isEmpty) return true;
  final name = file.name.toLowerCase();
  final rawType = file.type?.trim();
  final type = (rawType != null && rawType.isNotEmpty)
      ? rawType.split(';').first.trim().toLowerCase()
      : _mimeFromName(name);
  for (final token in tokens) {
    if (token == '*/*' || token == '*') return true;
    if (token.startsWith('.')) {
      if (name.endsWith(token)) return true;
    } else if (token.endsWith('/*')) {
      final prefix = token.substring(0, token.length - 1);
      if (type != null && type.startsWith(prefix)) return true;
    } else if (type == token) {
      return true;
    }
  }
  return false;
}

/// Lets a person choose one or more files, inspect their names and sizes, follow their upload, and
/// remove them.
class FileUpload extends StatefulWidget {
  const FileUpload({
    super.key,
    required this.label,
    required this.files,
    this.onChanged,
    this.accept,
    this.multiple = false,
    this.maxFiles,
    this.maxFileSize,
    this.description,
    this.error,
    this.disabled = false,
    this.browseLabel,
    this.removeLabel,
    this.onPick,
  });

  final String label;
  final List<UploadFile> files;
  final ValueChanged<List<UploadFile>>? onChanged;
  final String? accept;
  final bool multiple;
  final int? maxFiles;
  final int? maxFileSize;
  final String? description;
  final String? error;
  final bool disabled;
  final String? browseLabel;
  final String? removeLabel;
  final Future<List<UploadFile>?> Function()? onPick;

  @override
  State<FileUpload> createState() => _FileUploadState();
}

class _FileUploadState extends State<FileUpload> {
  bool _picking = false;

  Future<void> _pick() async {
    if (widget.disabled || _picking) return;
    final picker = widget.onPick;
    if (picker == null) return;
    setState(() => _picking = true);
    try {
      final picked = await picker();
      if (!mounted || widget.disabled || picked == null || picked.isEmpty) {
        return;
      }
      final valid = [
        for (final file in picked)
          if (_matchesAccept(file, widget.accept) &&
              (widget.maxFileSize == null ||
                  file.size == null ||
                  file.size! <= widget.maxFileSize!))
            file,
      ];
      if (valid.isEmpty) return;
      List<UploadFile> next;
      if (!widget.multiple) {
        next = [valid.first];
      } else {
        next = [...widget.files, ...valid];
        if (widget.maxFiles case final limit?) {
          if (limit <= 0) {
            next = const [];
          } else if (next.length > limit) {
            next = next.sublist(0, limit);
          }
        }
      }
      if (listEquals(next, widget.files)) return;
      widget.onChanged?.call(next);
    } finally {
      if (mounted) setState(() => _picking = false);
    }
  }

  void _removeAt(int index) {
    if (widget.disabled) return;
    widget.onChanged?.call([
      for (var i = 0; i < widget.files.length; i++)
        if (i != index) widget.files[i],
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final labels = Labels.of(context);
    final borderColor = widget.error != null
        ? c.fieldBorderInvalid
        : widget.disabled
        ? c.borderDefault
        : c.fieldBorder;
    return Semantics(
      container: true,
      explicitChildNodes: true,
      child: FieldFrame(
        label: widget.label,
        description: widget.description,
        error: widget.error,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: theme.space.s2,
          children: [
            Container(
              padding: EdgeInsets.all(theme.space.s3),
              decoration: BoxDecoration(
                color: widget.disabled
                    ? c.backgroundDisabled
                    : c.fieldBackground,
                borderRadius: BorderRadius.circular(theme.radius.md),
                border: Border.all(
                  color: borderColor,
                  width: widget.error != null
                      ? theme.border.widthThick
                      : theme.border.widthThin,
                ),
              ),
              alignment: AlignmentDirectional.centerStart,
              child: Button(
                label: widget.browseLabel ?? labels.browseFiles,
                variant: ButtonVariant.secondary,
                size: ControlSize.md,
                iconStart: IconName.upload,
                disabled: widget.disabled,
                loading: _picking,
                onPressed: widget.disabled ? null : _pick,
              ),
            ),
            for (var i = 0; i < widget.files.length; i++)
              () {
                final file = widget.files[i];
                final removeName = (widget.removeLabel ?? labels.removeItem)
                    .replaceAll('{name}', file.name);
                return Container(
                  constraints: BoxConstraints(minHeight: theme.sizes.controlMd),
                  padding: EdgeInsetsDirectional.only(
                    start: theme.space.s3,
                    end: theme.space.s1,
                    top: theme.space.s1,
                    bottom: theme.space.s1,
                  ),
                  decoration: BoxDecoration(
                    color: widget.disabled
                        ? c.backgroundDisabled
                        : c.fieldBackground,
                    borderRadius: BorderRadius.circular(theme.radius.md),
                    border: Border.all(
                      color: borderColor,
                      width: theme.border.widthThin,
                    ),
                  ),
                  child: Row(
                    spacing: theme.space.s2,
                    children: [
                      Icon(
                        IconName.fileText,
                        size: IconSize.sm,
                        color: widget.disabled
                            ? c.textDisabled
                            : file.status == UploadStatus.failed
                            ? c.statusDanger
                            : c.textSecondary,
                      ),
                      Expanded(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              file.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: theme.text(
                                theme.typography.body,
                                widget.disabled ? c.textDisabled : c.fieldText,
                              ),
                            ),
                            if (file.size != null ||
                                file.status == UploadStatus.uploaded)
                              Row(
                                spacing: theme.space.s2,
                                children: [
                                  if (file.size case final bytes?)
                                    Text(
                                      formatFileSize(bytes),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: theme.text(
                                        theme.typography.footnote,
                                        widget.disabled
                                            ? c.textDisabled
                                            : c.textSecondary,
                                      ),
                                    ),
                                  if (file.status == UploadStatus.uploaded)
                                    Icon(
                                      IconName.check,
                                      size: IconSize.sm,
                                      color: c.statusSuccess,
                                      label: labels.statusSuccess,
                                    ),
                                ],
                              ),
                            if (file.status == UploadStatus.uploading)
                              Padding(
                                padding: EdgeInsets.symmetric(
                                  vertical: theme.space.s1,
                                ),
                                child: ProgressBar(
                                  label: file.name,
                                  value: file.progress,
                                ),
                              ),
                            if (file.status == UploadStatus.failed)
                              Semantics(
                                liveRegion: true,
                                child: Text(
                                  file.error ?? labels.statusError,
                                  style: theme.text(
                                    theme.typography.footnote,
                                    c.statusDanger,
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                      IconButton(
                        label: removeName,
                        icon: IconName.x,
                        variant: ButtonVariant.ghost,
                        size: ControlSize.sm,
                        disabled: widget.disabled,
                        onPressed: widget.disabled ? null : () => _removeAt(i),
                      ),
                    ],
                  ),
                );
              }(),
          ],
        ),
      ),
    );
  }
}

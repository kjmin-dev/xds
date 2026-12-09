package acme.ui

import acme.tokens.Space
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

enum class AlertDialogTone { Default, Danger }

@Composable
fun AlertDialog(
    open: Boolean,
    title: String,
    description: String? = null,
    tone: AlertDialogTone = LocalComponentDefaults.current.alertDialog.tone ?: AlertDialogTone.Default,
    confirmLabel: String = LocalLabels.current.confirm,
    cancelLabel: String = LocalLabels.current.cancel,
    loading: Boolean = false,
    onConfirm: (() -> Unit)? = null,
    onCancel: (() -> Unit)? = null,
    onOpenChange: ((Boolean) -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    Dialog(
        open = open,
        title = title,
        description = description,
        dismissible = false,
        onClose = {
            if (!loading) {
                onCancel?.invoke()
                onOpenChange?.invoke(false)
            }
        },
        modifier = modifier,
        actions = {
            Row(horizontalArrangement = Arrangement.spacedBy(Space.s2)) {
                Button(
                    label = cancelLabel,
                    variant = ButtonVariant.Secondary,
                    size = ControlSize.Md,
                    enabled = !loading,
                    onClick = {
                        if (!loading) {
                            onCancel?.invoke()
                            onOpenChange?.invoke(false)
                        }
                    },
                )
                Button(
                    label = confirmLabel,
                    variant = if (tone == AlertDialogTone.Danger) ButtonVariant.Danger else ButtonVariant.Primary,
                    size = ControlSize.Md,
                    enabled = !loading,
                    onClick = {
                        if (!loading) onConfirm?.invoke()
                    },
                )
            }
        },
    )
}

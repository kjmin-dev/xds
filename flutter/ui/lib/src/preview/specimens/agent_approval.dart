import '../../../acme_ui.dart';
import '../shared.dart';

class AgentApprovalSpecimen extends StatefulWidget {
  const AgentApprovalSpecimen({super.key});

  @override
  State<AgentApprovalSpecimen> createState() => _AgentApprovalSpecimenState();
}

class _AgentApprovalSpecimenState extends State<AgentApprovalSpecimen> {
  AgentApprovalStatus _status = AgentApprovalStatus.pending;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    AgentApproval(
      title: 'Run database migration',
      description: 'Applies 2 pending schema migrations to staging.',
      tone: AgentApprovalTone.high,
      status: _status,
      details: 'prisma migrate deploy --schema=prisma/schema.prisma',
      onApprove: () => setState(() => _status = AgentApprovalStatus.approved),
      onEdit: () => setState(() => _status = AgentApprovalStatus.edited),
      onReject: () => setState(() => _status = AgentApprovalStatus.rejected),
    ),
    for (final (tone, status) in const [
      (AgentApprovalTone.medium, AgentApprovalStatus.rejected),
      (AgentApprovalTone.low, AgentApprovalStatus.approved),
    ])
      AgentApproval(title: 'Read the build log', tone: tone, status: status),
  ]);
}

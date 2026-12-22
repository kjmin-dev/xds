import '../../../acme_ui.dart';
import '../shared.dart';

class FormWizardSpecimen extends StatefulWidget {
  const FormWizardSpecimen({super.key});

  @override
  State<FormWizardSpecimen> createState() => _FormWizardSpecimenState();
}

class _FormWizardSpecimenState extends State<FormWizardSpecimen> {
  int _step = 0;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    FormWizard(
      label: 'Onboarding wizard',
      steps: const [
        FormWizardStep(
          id: 'account',
          title: 'Account',
          description: 'Profile details',
        ),
        FormWizardStep(
          id: 'team',
          title: 'Team',
          description: 'Invite members',
          optional: true,
        ),
        FormWizardStep(
          id: 'confirm',
          title: 'Confirm',
          description: 'Review settings',
        ),
      ],
      currentStep: _step,
      onStepChanged: (step) => setState(() => _step = step),
      onComplete: () => setState(() => _step = 0),
      child: Text(
        'Step ${_step + 1} content',
        variant: TextVariant.body,
        tone: TextTone.primary,
      ),
    ),
  ]);
}

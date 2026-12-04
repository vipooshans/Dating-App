import { PhaseRoadmapCard } from '@/components/phase-roadmap-card';
import { Screen } from '@/components/ui/screen';

export default function ProfileScreen() {
  return (
    <Screen title="Profile" subtitle="Your profile, privacy and settings.">
      <PhaseRoadmapCard
        icon="person"
        title="Account & profile"
        phase={3}
        features={[
          'Sign up, log in and verify email/phone',
          'Photos, bio, interests and hobbies (Phase 4)',
          'Location privacy and discovery controls',
          'Blocked accounts, delete account, log out',
        ]}
      />
      <PhaseRoadmapCard
        icon="diamond"
        title="LoveMap Premium"
        phase={10}
        features={['Advanced filters', 'Profile boost and travel mode', 'Premium badge']}
      />
    </Screen>
  );
}

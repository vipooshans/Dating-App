import { PhaseRoadmapCard } from '@/components/phase-roadmap-card';
import { ServerStatusCard } from '@/components/server-status-card';
import { BrandMark } from '@/components/ui/brand-mark';
import { Screen } from '@/components/ui/screen';
import { VerifyEmailBanner } from '@/components/verify-email-banner';

export default function DiscoverScreen() {
  return (
    <Screen title="Discover" subtitle="Swipe through people near you.">
      <BrandMark />
      <VerifyEmailBanner />
      <ServerStatusCard />
      <PhaseRoadmapCard
        icon="flame"
        title="Swipe discovery"
        phase={7}
        features={[
          'Swipe right to like, left to pass',
          'Super Like and undo',
          'Photo gallery, bio, interests and distance',
          'Mutual match animation',
        ]}
      />
    </Screen>
  );
}

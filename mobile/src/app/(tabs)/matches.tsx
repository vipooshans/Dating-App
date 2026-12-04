import { PhaseRoadmapCard } from '@/components/phase-roadmap-card';
import { Screen } from '@/components/ui/screen';

export default function MatchesScreen() {
  return (
    <Screen title="Matches" subtitle="People who liked you back.">
      <PhaseRoadmapCard
        icon="heart"
        title="Your matches"
        phase={7}
        features={['Mutual matches list', 'Unmatch and block', 'See who liked you (Premium)']}
      />
    </Screen>
  );
}

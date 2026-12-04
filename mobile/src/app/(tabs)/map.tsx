import { PhaseRoadmapCard } from '@/components/phase-roadmap-card';
import { Screen } from '@/components/ui/screen';

export default function NearbyMapScreen() {
  return (
    <Screen title="Nearby" subtitle="Explore people, date spots and events around you.">
      <PhaseRoadmapCard
        icon="map"
        title="Live nearby map"
        phase={5}
        features={[
          'Dark neon Google Map with your location',
          'Approximate, privacy-safe profile markers',
          'Distance filters: 1, 5, 10, 25, 50 km or custom',
          'Marker clustering and nearby user count',
        ]}
      />
      <PhaseRoadmapCard
        icon="cafe"
        title="Date spots & events"
        phase={12}
        features={['Cafes, restaurants, cinemas and parks', 'Public events and weekend activities', 'Save favourite places']}
      />
    </Screen>
  );
}

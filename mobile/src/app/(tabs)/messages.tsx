import { PhaseRoadmapCard } from '@/components/phase-roadmap-card';
import { Screen } from '@/components/ui/screen';

export default function MessagesScreen() {
  return (
    <Screen title="Messages" subtitle="Chat and call your matches.">
      <PhaseRoadmapCard
        icon="chatbubbles"
        title="Real-time chat"
        phase={8}
        features={[
          'Instant messages, images and voice notes',
          'Typing indicators and read receipts',
          'Online status and unread counts',
        ]}
      />
      <PhaseRoadmapCard
        icon="videocam"
        title="Video & audio calls"
        phase={9}
        features={['One-to-one calls with matches', 'Mute, switch camera, video on/off']}
      />
    </Screen>
  );
}

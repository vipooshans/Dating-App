/**
 * Seeds reference data only (the interest & hobby catalogue). Safe to run repeatedly.
 * No fake users are created — real accounts come from registration (Phase 3).
 *
 *   npm run db:seed
 */
import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';

import { InterestKind, PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const INTERESTS: { name: string; kind: InterestKind; emoji: string }[] = [
  // Interests
  { name: 'Music', kind: 'INTEREST', emoji: '🎵' },
  { name: 'Movies', kind: 'INTEREST', emoji: '🎬' },
  { name: 'Travel', kind: 'INTEREST', emoji: '✈️' },
  { name: 'Food', kind: 'INTEREST', emoji: '🍜' },
  { name: 'Coffee', kind: 'INTEREST', emoji: '☕' },
  { name: 'Fitness', kind: 'INTEREST', emoji: '💪' },
  { name: 'Technology', kind: 'INTEREST', emoji: '💻' },
  { name: 'Fashion', kind: 'INTEREST', emoji: '👗' },
  { name: 'Art', kind: 'INTEREST', emoji: '🎨' },
  { name: 'Books', kind: 'INTEREST', emoji: '📚' },
  { name: 'Nature', kind: 'INTEREST', emoji: '🌿' },
  { name: 'Animals', kind: 'INTEREST', emoji: '🐾' },
  { name: 'Spirituality', kind: 'INTEREST', emoji: '🧘' },
  { name: 'Sports', kind: 'INTEREST', emoji: '🏏' },
  { name: 'Volunteering', kind: 'INTEREST', emoji: '🤝' },
  { name: 'Startups', kind: 'INTEREST', emoji: '🚀' },
  // Hobbies
  { name: 'Photography', kind: 'HOBBY', emoji: '📷' },
  { name: 'Cooking', kind: 'HOBBY', emoji: '👩‍🍳' },
  { name: 'Hiking', kind: 'HOBBY', emoji: '🥾' },
  { name: 'Gaming', kind: 'HOBBY', emoji: '🎮' },
  { name: 'Dancing', kind: 'HOBBY', emoji: '💃' },
  { name: 'Singing', kind: 'HOBBY', emoji: '🎤' },
  { name: 'Playing guitar', kind: 'HOBBY', emoji: '🎸' },
  { name: 'Swimming', kind: 'HOBBY', emoji: '🏊' },
  { name: 'Cycling', kind: 'HOBBY', emoji: '🚴' },
  { name: 'Running', kind: 'HOBBY', emoji: '🏃' },
  { name: 'Yoga', kind: 'HOBBY', emoji: '🧘‍♀️' },
  { name: 'Drawing', kind: 'HOBBY', emoji: '✏️' },
  { name: 'Writing', kind: 'HOBBY', emoji: '✍️' },
  { name: 'Gardening', kind: 'HOBBY', emoji: '🌱' },
  { name: 'Board games', kind: 'HOBBY', emoji: '🎲' },
  { name: 'Surfing', kind: 'HOBBY', emoji: '🏄' },
];

async function main() {
  for (const item of INTERESTS) {
    await prisma.interest.upsert({
      where: { name: item.name },
      update: { kind: item.kind, emoji: item.emoji },
      create: item,
    });
  }
  const count = await prisma.interest.count();
  console.log(`🌱 Seeded interests — ${count} in catalogue`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

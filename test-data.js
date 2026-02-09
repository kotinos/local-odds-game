#!/usr/bin/env node

// Test script to populate the betting app with Super Bowl LX questions

const BASE_URL = 'http://127.0.0.1:3000';

async function createQuestion(title, type, options) {
  const response = await fetch(`${BASE_URL}/api/questions`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'x-admin-pin': '1234'
    },
    body: JSON.stringify({ title, type, options })
  });
  
  if (!response.ok) {
    console.error(`Failed to create question: ${title}`);
    return null;
  }
  
  const data = await response.json();
  console.log(`✅ Created: ${title}`);
  return data;
}

async function main() {
  console.log('🏈 Populating Super Bowl LX Betting App...\n');
  console.log('📋 THE GAME\n');

  // The Game
  await createQuestion(
    'Who will win Super Bowl LX?',
    'Winner',
    ['Seattle Seahawks', 'New England Patriots']
  );

  await createQuestion(
    'What will be the winning margin?',
    'Margin',
    ['1-3 points', '4-6 points', '7-9 points', '10+ points']
  );

  await createQuestion(
    'Will the final score of Super Bowl LX be a Scorigami?',
    'Scorigami',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will there be a Pick 6 in Super Bowl LX?',
    'Pick 6',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will there be a Kickoff or Punt returned for a TD?',
    'Return TD',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will there be a successful 2-Point Conversion?',
    '2PT Conversion',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will there be a successful 50+ yard Field Goal?',
    'Long FG',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will there be a safety in Super Bowl LX?',
    'Safety',
    ['Yes', 'No']
  );

  await createQuestion(
    'What will be the result of the opening coin toss?',
    'Coin Toss',
    ['Heads', 'Tails']
  );

  console.log('\n🎤 HALFTIME SHOW (Bad Bunny)\n');

  await createQuestion(
    'Who will make a guest appearance during the Halftime Show?',
    'Guest',
    ['Cardi B', 'Rauw Alejandro', 'Karol G', 'J Balvin', 'Drake', 'Rosalía', 'Other / None']
  );

  await createQuestion(
    'What will be the first song performed by Bad Bunny?',
    'First Song',
    ['"Tití Me Preguntó"', '"Me Porto Bonito"', '"Moscow Mule"', '"I Like It"', '"Monaco"', 'Other']
  );

  await createQuestion(
    'What will be the last song performed by Bad Bunny?',
    'Last Song',
    ['"DtMF" (Dakiti)', '"Ojitos Lindos"', '"El Apagón"', '"Después de la Playa"', 'Other']
  );

  await createQuestion(
    'Will Bad Bunny wear a dress or skirt during the performance?',
    'Fashion',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will Bad Bunny say "Fuck ICE" on stage?',
    'Politics',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will the Halftime Show video become the most-viewed on YouTube in the first month?',
    'YouTube',
    ['Yes', 'No']
  );

  console.log('\n🇺🇸 THE NATIONAL ANTHEM (Charlie Puth)\n');

  await createQuestion(
    'How long will the National Anthem last?',
    'Over/Under',
    ['Over 119.5 seconds', 'Under 119.5 seconds']
  );

  await createQuestion(
    'Will a player or coach be shown crying during the National Anthem?',
    'Emotion',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will Charlie Puth omit or forget a word of the National Anthem?',
    'Mistake',
    ['Yes', 'No']
  );

  console.log('\n🏆 MVP & PLAYER STATS\n');

  await createQuestion(
    'Who will win the Super Bowl LX MVP award?',
    'MVP',
    ['Jalen Hurts (Eagles)', 'Saquon Barkley (Eagles)', 'AJ Brown (Eagles)', 'Josh Allen (Bills)', 'James Cook (Bills)', 'Khalil Shakir (Bills)', 'The Field (Any other player)']
  );

  await createQuestion(
    'Will Saquon Barkley score an anytime touchdown?',
    'Touchdown',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will James Cook score an anytime touchdown?',
    'Touchdown',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will AJ Brown score an anytime touchdown?',
    'Touchdown',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will Khalil Shakir score an anytime touchdown?',
    'Touchdown',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will Josh Allen throw for over 250.5 yards?',
    'Passing Yards',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will Saquon Barkley rush for over 75.5 yards?',
    'Rushing Yards',
    ['Yes', 'No']
  );

  console.log('\n📢 COMMERCIALS & BROADCAST\n');

  await createQuestion(
    'What color Gatorade will be poured on the winning coach?',
    'Gatorade',
    ['Green/Yellow', 'Orange', 'Blue', 'Red', 'Purple', 'Clear/Water', 'None']
  );

  await createQuestion(
    'Will Temu air a commercial during the Super Bowl?',
    'Advertisers',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will Coinbase air a commercial during the Super Bowl?',
    'Advertisers',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will Duolingo air a commercial during the Super Bowl?',
    'Advertisers',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will the word "Olympics" be mentioned during the broadcast?',
    'Mentions',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will the word "President" be mentioned during the broadcast?',
    'Mentions',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will the word "Touchback" be mentioned during the broadcast?',
    'Mentions',
    ['Yes', 'No']
  );

  console.log('\n🌟 ATTENDANCE\n');

  await createQuestion(
    'Will Taylor Swift attend the game?',
    'Celebrity',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will Livvy Dunne attend the game?',
    'Celebrity',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will Justin Bieber attend the game?',
    'Celebrity',
    ['Yes', 'No']
  );

  await createQuestion(
    'Will Gavin Newsom attend the game?',
    'Politician',
    ['Yes', 'No']
  );

  console.log('\n✅ Done! Created 36 Super Bowl LX questions.');
  console.log('\n📱 Open http://localhost:3000 to see the app.');
  console.log('🔐 Admin PIN: 1234\n');
}

main().catch(console.error);

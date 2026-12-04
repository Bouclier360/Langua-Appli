import {
  AnthropicChatProvider,
  OpenAIModerationProvider,
  OpenAIRealtimeProvider,
  SimulationModerator,
  type ContentModerator,
  SimulationChatProvider,
  SimulationVoiceProvider,
  type ChatProvider,
  type VoiceSessionProvider,
} from '@lingualife/ai-engine';
import { createDatabase, runMigrations, seed } from '@lingualife/database';
import { buildApp } from './app';
import { loadConfig, type AppConfig } from './config';

export function createProviders(config: AppConfig): {
  voiceProvider: VoiceSessionProvider;
  chatProvider: ChatProvider;
  moderator: ContentModerator;
} {
  const voiceProvider =
    config.VOICE_PROVIDER === 'simulation'
      ? new SimulationVoiceProvider()
      : new OpenAIRealtimeProvider({
          apiKey: config.OPENAI_API_KEY,
          transcriptionModel: config.OPENAI_TRANSCRIPTION_MODEL,
        });
  const chatProvider =
    config.CHAT_PROVIDER === 'simulation'
      ? new SimulationChatProvider()
      : new AnthropicChatProvider({ apiKey: config.ANTHROPIC_API_KEY });
  // Topic moderation uses OpenAI's free moderation model; it follows the voice provider setting.
  const moderator =
    config.VOICE_PROVIDER === 'simulation'
      ? new SimulationModerator()
      : new OpenAIModerationProvider({
          apiKey: config.OPENAI_API_KEY,
          model: config.OPENAI_MODERATION_MODEL,
        });
  return { voiceProvider, chatProvider, moderator };
}

async function main(): Promise<void> {
  const config = loadConfig();
  if (process.env.RUN_MIGRATIONS_ON_START !== 'false') {
    await runMigrations(config.DATABASE_URL);
  }
  const { db, close } = createDatabase(config.DATABASE_URL);
  await seed(db);
  const app = await buildApp({ config, db, ...createProviders(config) });

  if (!config.OPENAI_API_KEY && config.VOICE_PROVIDER === 'openai') {
    app.log.warn(
      'OPENAI_API_KEY is not set: voice sessions will fail with provider_not_configured.',
    );
  }
  if (!config.ANTHROPIC_API_KEY && config.CHAT_PROVIDER === 'anthropic') {
    app.log.warn(
      'ANTHROPIC_API_KEY is not set: text messages will fail with provider_not_configured.',
    );
  }

  const shutdown = async () => {
    await app.close();
    await close();
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  await app.listen({ host: config.HOST, port: config.PORT });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

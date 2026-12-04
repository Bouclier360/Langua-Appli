/**
 * Voice transport: direct WebRTC connection from the phone to the OpenAI Realtime API,
 * authenticated with the short-lived client secret minted by our API (decision D3).
 *
 * The permanent provider key never reaches the device. Instructions, voice, VAD and
 * transcription settings were fixed server-side when the secret was minted; this client
 * only exchanges SDP, streams the microphone, and observes events.
 */
import { MediaStream, RTCPeerConnection, mediaDevices } from 'react-native-webrtc';

export type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'failed' | 'closed';

export interface VoiceConnectionHandlers {
  onEvent: (raw: string) => void;
  onStateChange: (state: ConnectionState) => void;
}

export interface VoiceConnection {
  setMuted(muted: boolean): void;
  /** Stops the AI mid-sentence (the learner can also simply talk over it: barge-in). */
  interrupt(): void;
  close(): void;
}

const SDP_TIMEOUT_MS = 15_000;

export async function connectOpenAIRealtime(
  transport: { clientSecret: string; sdpUrl: string; model: string },
  handlers: VoiceConnectionHandlers,
): Promise<VoiceConnection> {
  const pc = new RTCPeerConnection({ iceServers: [] });
  let localStream: MediaStream | null = null;
  let closed = false;

  const close = () => {
    if (closed) return;
    closed = true;
    try {
      channel.close();
    } catch {
      /* already closed */
    }
    localStream?.getTracks().forEach((t) => t.stop());
    pc.close();
    handlers.onStateChange('closed');
  };

  pc.addEventListener('connectionstatechange', () => {
    const s = pc.connectionState;
    if (s === 'connected') handlers.onStateChange('connected');
    else if (s === 'disconnected') handlers.onStateChange('disconnected');
    else if (s === 'failed') handlers.onStateChange('failed');
  });

  // Remote audio tracks are played automatically by react-native-webrtc.
  const channel = pc.createDataChannel('oai-events');
  channel.addEventListener('message', (e) => {
    if (typeof e.data === 'string') handlers.onEvent(e.data);
  });
  channel.addEventListener('open', () => {
    // Ask the companion to open the conversation (the greeting is defined by the
    // server-side instructions; no prompt text is sent from the device).
    channel.send(JSON.stringify({ type: 'response.create' }));
  });

  try {
    handlers.onStateChange('connecting');
    localStream = (await mediaDevices.getUserMedia({ audio: true, video: false })) as MediaStream;
    for (const track of localStream.getAudioTracks()) pc.addTrack(track, localStream);

    const offer = await pc.createOffer({});
    await pc.setLocalDescription(offer);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SDP_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(`${transport.sdpUrl}?model=${encodeURIComponent(transport.model)}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${transport.clientSecret}`,
          'Content-Type': 'application/sdp',
        },
        body: offer.sdp ?? '',
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) throw new Error(`Voice connection refused (${res.status})`);
    const answer = await res.text();
    await pc.setRemoteDescription({ type: 'answer', sdp: answer });
  } catch (err) {
    close();
    handlers.onStateChange('failed');
    throw err;
  }

  return {
    setMuted(muted) {
      localStream?.getAudioTracks().forEach((t) => {
        t.enabled = !muted;
      });
    },
    interrupt() {
      if (channel.readyState !== 'open') return;
      channel.send(JSON.stringify({ type: 'response.cancel' }));
      channel.send(JSON.stringify({ type: 'output_audio_buffer.clear' }));
    },
    close,
  };
}

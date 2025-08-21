import { ViroARTrackingTargets } from '@reactvision/react-viro';

export const MARKER_CODE = '5vS4fB';
export const API_BASE =
  'https://0564672ee1fa.ngrok-free.app/campaign-manager/ar';
export const ANALYTICS_ENDPOINT = `${API_BASE}/analytics`;

let currentIp: string | null = null;

// Simple helper for analytics
export async function sendAnalytics(event: string, extra: any = {}) {
  try {
    // 1. Get client IP
    if (!currentIp) {
      const ipRes = await fetch('https://api6.ipify.org/?format=json');
      const { ip } = await ipRes.json();
      currentIp = ip;
    }

    await fetch(ANALYTICS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ip: currentIp,
        markerCode: MARKER_CODE,
        event,
        ...extra,
      }),
    });
  } catch (err) {
    console.warn('Analytics failed', err);
  }
}

export function createTrackingTargets(
  markerImageUrl: string,
  physicalWidth: number,
) {
  ViroARTrackingTargets.createTargets({
    campaignMarker: {
      source: { uri: markerImageUrl },
      orientation: 'Up',
      physicalWidth: physicalWidth,
    },
  });
}

export function getVideoAspectRatio(videoDimensions: {
  width: number;
  height: number;
}) {
  return videoDimensions.height / videoDimensions.width;
}

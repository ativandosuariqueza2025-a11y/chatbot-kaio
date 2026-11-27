/**
 * ARQUIVO DE CONFIGURAÇÃO DO FUNIL — KAIO MENDES
 * Substitua as URLs e informações abaixo pelos seus arquivos e links reais.
 */

export const NOME = "Kaio Mendes";

// Deixe vazio ("") para exibir o avatar redondo com as iniciais "KM", ou cole a URL da foto de perfil
export const AVATAR_URL = "https://imagedelivery.net/LAPOMaLM6kW2Iw_br68SMA/b4f62c76-7225-4d8f-89d0-06915c47e500/public";

// Número de WhatsApp exibido nas etapas finais
export const WHATSAPP_NUMERO = "(62) 9405-6357";

// Link da plataforma do Agente (aberto na Etapa 9)
export const LINK_FORNECEDOR = "https://www.tikedit.site/";

export interface VideoAsset {
  mp4Url: string;
  hlsUrl?: string;
  mp3Url: string;
  posterUrl: string;
  previewUrl?: string;
}

// Vídeo inicial via Cloudflare Stream (HLS adaptativo global) + demais vídeos em MP4 otimizado
export const VIDEO_INICIAL: VideoAsset = {
  mp4Url: "/assets/videos/video_inicial.mp4?v=3",
  hlsUrl: "https://videodelivery.net/04f8bedfabe66613a74626b63d40b227/manifest/video.m3u8",
  mp3Url: "",
  posterUrl: "/assets/videos/video_inicial.jpg?v=3",
  previewUrl: "/assets/videos/preview_inicial.mp4?v=4",
};

export const VIDEO_1: VideoAsset = {
  mp4Url: "/assets/videos/video_1.mp4?v=3",
  hlsUrl: "https://videodelivery.net/648f7660863b79674483505d49e6666e/manifest/video.m3u8",
  mp3Url: "",
  posterUrl: "/assets/videos/video_1.jpg?v=3",
  previewUrl: "/assets/videos/preview_1.mp4?v=4",
};

export const VIDEO_2: VideoAsset = {
  mp4Url: "/assets/videos/video_2.mp4?v=3",
  hlsUrl: "https://videodelivery.net/36c5f9c826b4702d963a6eb43b92b37c/manifest/video.m3u8",
  mp3Url: "",
  posterUrl: "/assets/videos/video_2.jpg?v=3",
  previewUrl: "/assets/videos/preview_2.mp4?v=4",
};

export const VIDEO_3: VideoAsset = {
  mp4Url: "/assets/videos/video_3.mp4?v=3",
  hlsUrl: "https://videodelivery.net/b6d74f8565804df9a6934c2b8c84cb21/manifest/video.m3u8",
  mp3Url: "",
  posterUrl: "/assets/videos/video_3.jpg?v=3",
  previewUrl: "/assets/videos/preview_3.mp4?v=4",
};

// Mantidos por compatibilidade
export const VIDEO_INICIAL_URL = VIDEO_INICIAL.mp4Url;
export const VIDEO_1_URL = VIDEO_1.mp4Url;
export const VIDEO_2_URL = VIDEO_2.mp4Url;
export const VIDEO_3_URL = VIDEO_3.mp4Url;

// URL do áudio inicial da Etapa 1
export const AUDIO_INICIAL_URL = "/assets/aistudio/WhatsApp_Ptt_2026-11-03_at_18.35.33_8d4b35ef.ogg";

// URL do áudio da Etapa 2
export const AUDIO_ETAPA_2_URL = "/assets/aistudio/WhatsApp_Ptt_2026-11-03_at_20.56.41_c268af42.ogg";

// URL do áudio da Etapa 3 (logo abaixo do vídeo)
export const AUDIO_ETAPA_3_URL = "/assets/aistudio/WhatsApp_Ptt_2026-11-05_at_23.54.53_f365774a.ogg";

// URL do áudio da Etapa 7
export const AUDIO_URL = "/assets/aistudio/WhatsApp_Ptt_2026-11-18_at_17.20.53_e034dd87.ogg";

// URL do áudio da Etapa 8 (requisitos)
export const AUDIO_ETAPA_8_URL = "/assets/aistudio/WhatsApp_Ptt_2026-11-18_at_17.55.02_d1b7fe42.ogg";

// URL do áudio da Etapa 9 (ainda não tem o agente)
export const AUDIO_ETAPA_9_URL = "/assets/aistudio/WhatsApp_Ptt_2026-11-18_at_18.24.39_8aa27a0a.ogg";

// URL do áudio da Etapa 9b (já tem o agente)
export const AUDIO_ETAPA_9B_URL = "/assets/aistudio/WhatsApp_Ptt_2026-11-18_at_18.27.58_7521dfda.ogg";

// URL da imagem enviada na Etapa 1 (deixe vazio para usar o card visual placeholder ou cole a URL da sua imagem)
export const IMAGEM_INICIAL_URL = "https://imagedelivery.net/LAPOMaLM6kW2Iw_br68SMA/4bfbca04-0ff2-40d8-d9fc-b28f22d55300/public";

// Lista de URLs de imagens de depoimentos da Etapa 8
export const DEPOIMENTOS: string[] = [
  "/assets/aistudio/Captura_de_Tela_2026-11-12_a__s__11.39.25_fc2dd7b1.PNG",
  "/assets/aistudio/1B7DE32C-CA8B-4060-8D81-7EAC26D0FECF_a9fb0e08.PNG",
  "/assets/aistudio/Captura_de_Tela_2026-11-12_a__s__15.59.05_29cda964.PNG",
  "/assets/aistudio/IMG_2255_330d49a3.PNG",
  "/assets/aistudio/IMG_2262_a0aaa8bc.PNG",
];

// Trava de mídia: exige assistir vídeos e ouvir áudios até o final para liberar a próxima etapa
export const EXIGIR_MIDIA_ATE_O_FINAL = true;

export const CONFIG = {
  NOME,
  AVATAR_URL,
  WHATSAPP_NUMERO,
  LINK_FORNECEDOR,
  VIDEO_INICIAL_URL,
  VIDEO_1_URL,
  VIDEO_2_URL,
  VIDEO_3_URL,
  AUDIO_INICIAL_URL,
  AUDIO_ETAPA_2_URL,
  AUDIO_ETAPA_3_URL,
  AUDIO_URL,
  AUDIO_ETAPA_8_URL,
  AUDIO_ETAPA_9_URL,
  AUDIO_ETAPA_9B_URL,
  IMAGEM_INICIAL_URL,
  DEPOIMENTOS,
  EXIGIR_MIDIA_ATE_O_FINAL,
};

/**
 * Analytics simples no console:
 * Registra apenas a etapa e o índice do clique, SEM guardar o conteúdo/texto das respostas.
 */
export function trackFunnelEvent(
  eventType: "step_reached" | "option_clicked" | "back_clicked" | "video_unmuted" | "video_completed" | "audio_played" | "cta_clicked" | "whatsapp_copied",
  payload: { stepId: string; optionIndex?: number }
) {
  console.info("[FunnelAnalytics]", {
    event: eventType,
    step: payload.stepId,
    ...(payload.optionIndex !== undefined ? { optionIndex: payload.optionIndex } : {}),
    timestamp: new Date().toISOString(),
  });
}

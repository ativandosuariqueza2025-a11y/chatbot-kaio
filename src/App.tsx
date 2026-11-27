/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  CheckCheck,
  ChevronRight,
  ExternalLink,
  MessageCircle,
  ShoppingBag,
  Sparkles,
  Store,
  TrendingUp,
  Truck,
  CheckCircle2,
  HelpCircle,
  DollarSign,
  PlayCircle,
} from "lucide-react";
import {
  AVATAR_URL,
  AUDIO_INICIAL_URL,
  AUDIO_ETAPA_2_URL,
  AUDIO_ETAPA_3_URL,
  AUDIO_URL,
  AUDIO_ETAPA_8_URL,
  AUDIO_ETAPA_9_URL,
  AUDIO_ETAPA_9B_URL,
  DEPOIMENTOS,
  EXIGIR_MIDIA_ATE_O_FINAL,
  IMAGEM_INICIAL_URL,
  LINK_FORNECEDOR,
  NOME,
  VIDEO_INICIAL,
  VIDEO_1,
  VIDEO_2,
  VIDEO_3,
  VideoAsset,
  WHATSAPP_NUMERO,
  trackFunnelEvent,
} from "./config";
import { VideoMessage } from "./components/VideoMessage";
import { AudioMessage } from "./components/AudioMessage";
import {
  preloadVideoImmediate,
  queueNextVideoPreload,
} from "./utils/videoCache";

type StepId = "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "9b";

interface FunnelOption {
  label: string;
  nextStep: StepId;
  thumbnailIcon?: "beginner" | "seller" | "how" | "continue" | "price" | "sale" | "help" | "start" | "no_supplier" | "has_supplier";
  thumbnailUrl?: string;
}

type KaioMessageItem =
  | { type: "text"; text: string }
  | { type: "image_with_caption"; imageUrl: string; caption: string }
  | { type: "video"; video: VideoAsset; label: string }
  | { type: "audio"; audioUrl: string }
  | { type: "testimonials"; images: string[] };

interface FunnelStep {
  id: StepId;
  progressPct: number;
  hasVideo?: boolean;
  messages: KaioMessageItem[];
  options: FunnelOption[];
  isFinal?: "9" | "9b";
}

interface ChatBubble {
  id: string;
  sender: "kaio" | "user";
  stepId: StepId;
  time: string;
  content: KaioMessageItem | { type: "user_reply"; text: string };
}

function getCurrentTimeHHMM(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Renderiza texto com suporte a trechos em **negrito**
 */
function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-bold text-gray-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const STEPS: Record<StepId, FunnelStep> = {
  "1": {
    id: "1",
    progressPct: 11,
    hasVideo: true,
    messages: [
      {
        type: "audio",
        audioUrl: AUDIO_INICIAL_URL,
      },
      {
        type: "video",
        video: VIDEO_INICIAL,
        label: "VÍDEO • TikTok Shop sem estoque",
      },
      {
        type: "text",
        text: "Você está começando ou já vende no TikTok Shop?",
      },
    ],
    options: [
      {
        label: "Estou começando",
        nextStep: "2",
        thumbnailIcon: "beginner",
      },
      {
        label: "Já vendo no TikTok Shop",
        nextStep: "2",
        thumbnailIcon: "seller",
      },
    ],
  },
  "2": {
    id: "2",
    progressPct: 22,
    messages: [
      {
        type: "audio",
        audioUrl: AUDIO_ETAPA_2_URL,
      },
    ],
    options: [
      {
        label: "Quero entender como funciona",
        nextStep: "3",
        thumbnailIcon: "how",
      },
    ],
  },
  "3": {
    id: "3",
    progressPct: 38,
    hasVideo: true,
    messages: [
      {
        type: "video",
        video: VIDEO_1,
        label: "VÍDEO 1 • Como funciona o Agente",
      },
      {
        type: "audio",
        audioUrl: AUDIO_ETAPA_3_URL,
      },
    ],
    options: [
      {
        label: "Como eu crio os vídeos ultra-realistas?",
        nextStep: "5",
        thumbnailIcon: "price",
      },
    ],
  },
  "4": {
    id: "4",
    progressPct: 44,
    messages: [],
    options: [],
  },
  "5": {
    id: "5",
    progressPct: 55,
    hasVideo: true,
    messages: [
      {
        type: "video",
        video: VIDEO_2,
        label: "VÍDEO • Criando vídeos ultra-realistas",
      },
    ],
    options: [
      {
        label: "E como recebo as comissões ?",
        nextStep: "6",
        thumbnailIcon: "sale",
      },
    ],
  },
  "6": {
    id: "6",
    progressPct: 66,
    hasVideo: true,
    messages: [
      {
        type: "video",
        video: VIDEO_3,
        label: "VÍDEO • Recebendo comissões no TikTok Shop",
      },
    ],
    options: [
      {
        label: "E como você me ajuda?",
        nextStep: "7",
        thumbnailIcon: "help",
      },
    ],
  },
  "7": {
    id: "7",
    progressPct: 77,
    messages: [
      {
        type: "audio",
        audioUrl: AUDIO_URL,
      },
    ],
    options: [
      {
        label: "Gostei, como eu começo?",
        nextStep: "8",
        thumbnailIcon: "start",
      },
    ],
  },
  "8": {
    id: "8",
    progressPct: 88,
    messages: [
      {
        type: "text",
        text: "Show!",
      },
      {
        type: "text",
        text: "Essas aqui são algumas pessoas que já tão dentro da comunidade e participam do projeto comigo 👇",
      },
      {
        type: "testimonials",
        images: DEPOIMENTOS,
      },
      {
        type: "text",
        text: "Todas começaram do zero e sem me pagar nada, assim como você.",
      },
      {
        type: "audio",
        audioUrl: AUDIO_ETAPA_8_URL,
      },
      {
        type: "text",
        text: "Você já tem todos os requisitos?",
      },
    ],
    options: [
      {
        label: "Ainda não tenho o Agente",
        nextStep: "9",
        thumbnailIcon: "no_supplier",
      },
      {
        label: "Já tenho todos, incluindo Agente",
        nextStep: "9b",
        thumbnailIcon: "has_supplier",
      },
    ],
  },
  "9": {
    id: "9",
    progressPct: 100,
    isFinal: "9",
    messages: [
      {
        type: "audio",
        audioUrl: AUDIO_ETAPA_9_URL,
      },
      {
        type: "text",
        text: "O seu único investimento será o Agente, você não terá mais nenhum custo.",
      },
    ],
    options: [],
  },
  "9b": {
    id: "9b",
    progressPct: 100,
    isFinal: "9b",
    messages: [
      {
        type: "audio",
        audioUrl: AUDIO_ETAPA_9B_URL,
      },
      {
        type: "text",
        text: "O seu único investimento será o Agente, você não terá mais nenhum custo.",
      },
    ],
    options: [],
  },
};

const TYPING_DELAY_MS = 1200;

export default function App() {
  const [currentStepId, setCurrentStepId] = useState<StepId>("1");
  const [stepHistory, setStepHistory] = useState<StepId[]>([]);
  const [bubbles, setBubbles] = useState<ChatBubble[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [stepMessagesDone, setStepMessagesDone] = useState(false);
  const [completedMedia, setCompletedMedia] = useState<Record<string, boolean>>({});
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [initialImgBroken, setInitialImgBroken] = useState(false);

  const chatContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const sequenceRunIdRef = useRef(0);
  const resumeAfterMediaRef = useRef<(() => void) | null>(null);
  const waitingMediaBubbleIdRef = useRef<string | null>(null);
  const hasNextMessageAfterMediaRef = useRef(false);
  const hasFiredLeadRef = useRef(false);

  const currentStep = STEPS[currentStepId];

  // Auto-scroll to the bottom whenever bubbles, typing indicator, or options change
  const scrollToBottom = () => {
    requestAnimationFrame(() => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTo({
          top: chatContainerRef.current.scrollHeight,
          behavior: "smooth",
        });
      }
    });
  };

  useEffect(() => {
    scrollToBottom();
  }, [bubbles, isTyping, stepMessagesDone, completedMedia]);

  // Run sequential message delivery for a step
  const runStepSequence = (stepId: StepId) => {
    const step = STEPS[stepId];
    const runId = ++sequenceRunIdRef.current;

    trackFunnelEvent("step_reached", { stepId });
    setStepMessagesDone(false);
    resumeAfterMediaRef.current = null;
    waitingMediaBubbleIdRef.current = null;
    hasNextMessageAfterMediaRef.current = false;
    setIsTyping(true);

    let msgIndex = 0;

    const deliverNext = (skipTypingDelay = false) => {
      if (sequenceRunIdRef.current !== runId) return;

      if (msgIndex >= step.messages.length) {
        setIsTyping(false);
        setStepMessagesDone(true);
        return;
      }

      setIsTyping(true);
      scrollToBottom();

      const delay = skipTypingDelay ? 150 : TYPING_DELAY_MS;

      setTimeout(() => {
        if (sequenceRunIdRef.current !== runId) return;

        const item = step.messages[msgIndex];
        const newBubble: ChatBubble = {
          id: `${stepId}-msg-${msgIndex}-${Date.now()}`,
          sender: "kaio",
          stepId,
          time: getCurrentTimeHHMM(),
          content: item,
        };

        setIsTyping(false);
        setBubbles((prev) => [...prev, newBubble]);
        msgIndex++;

        if (EXIGIR_MIDIA_ATE_O_FINAL && (item.type === "video" || item.type === "audio")) {
          // Pause sequence until the user finishes watching the video or listening to the audio
          waitingMediaBubbleIdRef.current = newBubble.id;
          hasNextMessageAfterMediaRef.current = msgIndex < step.messages.length;

          resumeAfterMediaRef.current = () => {
            if (sequenceRunIdRef.current !== runId) return;
            resumeAfterMediaRef.current = null;
            waitingMediaBubbleIdRef.current = null;
            hasNextMessageAfterMediaRef.current = false;
            if (msgIndex < step.messages.length) {
              deliverNext(true);
            } else {
              setIsTyping(false);
              setStepMessagesDone(true);
            }
          };
          return;
        }

        if (msgIndex < step.messages.length) {
          // Brief pause before next typing indicator starts
          setTimeout(() => {
            if (sequenceRunIdRef.current !== runId) return;
            deliverNext(false);
          }, 250);
        } else {
          setStepMessagesDone(true);
        }
      }, delay);
    };

    deliverNext(false);
  };

  // Pré-carrega em RAM apenas vídeos MP4 sem HLS (vídeos em Cloudflare Stream já usam streaming adaptativo)
  useEffect(() => {
    if (currentStepId === "1") {
      if (!VIDEO_INICIAL.hlsUrl) {
        preloadVideoImmediate(VIDEO_INICIAL.mp4Url).then(() => {
          if (!VIDEO_1.hlsUrl) queueNextVideoPreload(VIDEO_1.mp4Url);
        });
      }
    } else if (currentStepId === "2" || currentStepId === "3") {
      if (!VIDEO_1.hlsUrl) {
        preloadVideoImmediate(VIDEO_1.mp4Url).then(() => {
          if (!VIDEO_2.hlsUrl) queueNextVideoPreload(VIDEO_2.mp4Url);
        });
      } else if (!VIDEO_2.hlsUrl) {
        queueNextVideoPreload(VIDEO_2.mp4Url);
      }
    } else if (currentStepId === "5") {
      if (!VIDEO_2.hlsUrl) {
        preloadVideoImmediate(VIDEO_2.mp4Url).then(() => {
          if (!VIDEO_3.hlsUrl) queueNextVideoPreload(VIDEO_3.mp4Url);
        });
      } else if (!VIDEO_3.hlsUrl) {
        queueNextVideoPreload(VIDEO_3.mp4Url);
      }
    } else if (currentStepId === "6" && !VIDEO_3.hlsUrl) {
      void preloadVideoImmediate(VIDEO_3.mp4Url);
    }
  }, [currentStepId]);

  // Dispara o evento Meta Pixel "Lead" uma única vez quando a conversa termina (etapas finais 9 ou 9b)
  useEffect(() => {
    if (!stepMessagesDone || !currentStep.isFinal || hasFiredLeadRef.current) {
      return;
    }

    const storageKey = "fb_lead_fired_1678036323983732";
    try {
      if (sessionStorage.getItem(storageKey)) {
        hasFiredLeadRef.current = true;
        return;
      }
    } catch {
      // Ignore storage access errors in private mode/iframes
    }

    hasFiredLeadRef.current = true;
    try {
      sessionStorage.setItem(storageKey, "1");
    } catch {
      // Ignore storage write errors
    }

    const fbq = (window as Window & { fbq?: (...args: unknown[]) => void }).fbq;
    if (typeof fbq === "function") {
      fbq("track", "Lead", { content_name: `funnel_complete_${currentStep.isFinal}` });
    }
  }, [stepMessagesDone, currentStep.isFinal]);

  // Start Step 1 on mount
  useEffect(() => {
    runStepSequence("1");
    return () => {
      sequenceRunIdRef.current++;
    };
  }, []);

  const handleSelectOption = (option: FunnelOption, optionIndex: number) => {
    trackFunnelEvent("option_clicked", {
      stepId: currentStepId,
      optionIndex,
    });

    const userBubble: ChatBubble = {
      id: `user-${currentStepId}-${Date.now()}`,
      sender: "user",
      stepId: currentStepId,
      time: getCurrentTimeHHMM(),
      content: {
        type: "user_reply",
        text: option.label,
      },
    };

    setBubbles((prev) => [...prev, userBubble]);
    setStepHistory((prev) => [...prev, currentStepId]);
    setCurrentStepId(option.nextStep);
    runStepSequence(option.nextStep);
  };

  const handleGoBack = () => {
    if (stepHistory.length === 0) return;

    // Cancel any ongoing typing sequence
    sequenceRunIdRef.current++;
    resumeAfterMediaRef.current = null;
    waitingMediaBubbleIdRef.current = null;
    hasNextMessageAfterMediaRef.current = false;
    setIsTyping(false);

    const previousStepId = stepHistory[stepHistory.length - 1];
    trackFunnelEvent("back_clicked", { stepId: currentStepId });

    // Remove bubbles from currentStepId and the user's reply bubble from previousStepId
    setBubbles((prev) =>
      prev.filter((b) => {
        if (b.stepId === currentStepId) return false;
        if (b.stepId === previousStepId && b.sender === "user") return false;
        return true;
      })
    );

    // Ensure all media in the previous step remain marked as completed
    setCompletedMedia((prev) => {
      const next = { ...prev };
      bubbles.forEach((b) => {
        if (b.stepId === previousStepId) {
          next[b.id] = true;
        }
      });
      return next;
    });

    setStepHistory((prev) => prev.slice(0, -1));
    setCurrentStepId(previousStepId);
    setStepMessagesDone(true);
  };

  const getWhatsAppDirectUrl = () => {
    const digits = WHATSAPP_NUMERO.replace(/\D/g, "");
    const phone = digits.length >= 10 ? (digits.startsWith("55") ? digits : `55${digits}`) : digits;
    const text = encodeURIComponent("Oi Kaio! Já tenho todos os requisitos e quero receber o curso gratuito.");
    return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
  };

  const currentStepBubbles = bubbles.filter((b) => b.stepId === currentStepId);

  const isWaitingForVideo =
    EXIGIR_MIDIA_ATE_O_FINAL &&
    currentStepBubbles.some(
      (b) => b.content.type === "video" && !completedMedia[b.id]
    );

  const isWaitingForAudio =
    EXIGIR_MIDIA_ATE_O_FINAL &&
    currentStepBubbles.some(
      (b) => b.content.type === "audio" && !completedMedia[b.id]
    );

  const showOptions =
    stepMessagesDone &&
    !isTyping &&
    !isWaitingForVideo &&
    !isWaitingForAudio &&
    currentStep.options.length > 0;

  const renderOptionThumbnail = (option: FunnelOption) => {
    if (option.thumbnailUrl) {
      return (
        <img
          src={option.thumbnailUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="w-9 h-9 rounded-lg object-cover shrink-0 border border-emerald-900/10"
        />
      );
    }

    const iconClass = "w-[18px] h-[18px] text-white";
    let iconNode = <Sparkles className={iconClass} />;

    switch (option.thumbnailIcon) {
      case "beginner":
        iconNode = <Sparkles className={iconClass} />;
        break;
      case "seller":
        iconNode = <Store className={iconClass} />;
        break;
      case "how":
        iconNode = <HelpCircle className={iconClass} />;
        break;
      case "continue":
        iconNode = <PlayCircle className={iconClass} />;
        break;
      case "price":
        iconNode = <DollarSign className={iconClass} />;
        break;
      case "sale":
        iconNode = <Truck className={iconClass} />;
        break;
      case "help":
        iconNode = <TrendingUp className={iconClass} />;
        break;
      case "start":
        iconNode = <ShoppingBag className={iconClass} />;
        break;
      case "no_supplier":
        iconNode = <Truck className={iconClass} />;
        break;
      case "has_supplier":
        iconNode = <CheckCircle2 className={iconClass} />;
        break;
    }

    return (
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0f5c45] to-[#198261] flex items-center justify-center shrink-0 shadow-sm shadow-[#0f5c45]/20 ring-1 ring-inset ring-white/15 group-hover:scale-[1.04] transition-transform">
        {iconNode}
      </div>
    );
  };

  return (
    <div className="min-h-dvh w-full bg-[#f1f5f1] flex items-center justify-center sm:p-4 font-sans antialiased">
      {/* Card centralizado max ~420px */}
      <div className="w-full max-w-[420px] h-dvh sm:h-[88dvh] sm:max-h-[820px] bg-[#ece5dd] sm:rounded-3xl shadow-xl overflow-hidden flex flex-col border border-black/5">
        {/* Cabeçalho verde-escuro (#0f5c45) */}
        <header className="bg-[#0f5c45] text-white px-4 py-3 flex items-center gap-3 shrink-0 shadow-sm z-20">
          <div className="relative w-10 h-10 rounded-full overflow-hidden bg-[#18775b] border border-white/20 flex items-center justify-center shrink-0">
            {AVATAR_URL && !avatarBroken ? (
              <img
                src={AVATAR_URL}
                alt={NOME}
                referrerPolicy="no-referrer"
                onError={() => setAvatarBroken(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-bold text-sm tracking-wider text-white select-none">
                KM
              </span>
            )}
          </div>

          <div className="flex flex-col min-w-0">
            <h1 className="font-bold text-base leading-tight text-white truncate">
              {NOME}
            </h1>
            <span className="text-xs text-[#4ade80] font-medium leading-tight mt-0.5">
              ● online
            </span>
          </div>
        </header>

        {/* Barra de progresso fina verde logo abaixo do cabeçalho */}
        <div className="w-full h-1.5 bg-[#d6cfc7] shrink-0 overflow-hidden z-20">
          <div
            className="h-full bg-[#25d366] transition-all duration-500 ease-out"
            style={{ width: `${currentStep.progressPct}%` }}
          />
        </div>

        {/* Área de mensagens com fundo estilo WhatsApp */}
        <main
          ref={chatContainerRef}
          className="flex-1 overflow-y-auto px-3 py-4 space-y-2.5 scroll-smooth bg-[#efeae2] bg-[url('/assets/aistudio/WhatsApp_Image_2026-11-03_at_21.41.19_db1e1a00.jpeg')] bg-repeat bg-[length:380px_auto]"
        >
          {/* Selo "HOJE" no topo */}
          <div className="flex justify-center mb-3">
            <span className="bg-[#e1f2fb] text-gray-600 text-[11px] font-semibold px-3 py-1 rounded-lg shadow-2xs uppercase tracking-wider select-none">
              HOJE
            </span>
          </div>

          {/* Lista de balões */}
          {bubbles.map((bubble) => {
            if (bubble.sender === "user" && bubble.content.type === "user_reply") {
              return (
                <div key={bubble.id} className="flex justify-end">
                  <div className="bg-[#dcf8c6] text-gray-900 rounded-2xl rounded-tr-sm px-3.5 py-2 shadow-2xs max-w-[85%] border border-black/5">
                    <p className="text-[14.5px] leading-snug break-words">
                      {bubble.content.text}
                    </p>
                    <div className="flex items-center justify-end gap-1 mt-1">
                      <span className="text-[11px] text-gray-500 leading-none">
                        {bubble.time}
                      </span>
                      <CheckCheck className="w-3.5 h-3.5 text-[#34b7f1] shrink-0" />
                    </div>
                  </div>
                </div>
              );
            }

            const item = bubble.content as KaioMessageItem;

            if (item.type === "text") {
              return (
                <div key={bubble.id} className="flex justify-start">
                  <div className="bg-white text-gray-800 rounded-2xl rounded-tl-sm px-3.5 py-2.5 shadow-2xs max-w-[86%] border border-black/5">
                    <p className="text-[14.5px] leading-relaxed break-words">
                      {renderFormattedText(item.text)}
                    </p>
                    <div className="flex items-center justify-end mt-1">
                      <span className="text-[11px] text-gray-400 leading-none">
                        {bubble.time}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }

            if (item.type === "image_with_caption") {
              return (
                <div key={bubble.id} className="flex justify-start">
                  <div className="bg-white text-gray-800 rounded-2xl rounded-tl-sm p-1.5 shadow-2xs max-w-[86%] border border-black/5">
                    <div className="relative rounded-xl overflow-hidden bg-white mb-2">
                      {item.imageUrl && !initialImgBroken ? (
                        <img
                          src={item.imageUrl}
                          alt="TikTok Shop sem estoque"
                          referrerPolicy="no-referrer"
                          onError={() => setInitialImgBroken(true)}
                          className="w-full h-auto block object-cover scale-[1.03]"
                        />
                      ) : (
                        <div className="bg-[#0b0d12] rounded-xl overflow-hidden">
                          {/* Detalhes luminosos em ciano (#25f4ee) e rosa (#fe2c55) */}
                          <div className="h-1 w-full bg-gradient-to-r from-[#25f4ee] via-[#fe2c55] to-[#25f4ee]" />
                          <div className="p-4 text-white flex flex-col justify-between min-h-[155px] relative overflow-hidden">
                          <div className="absolute -top-10 -right-10 w-28 h-28 rounded-full bg-[#fe2c55]/20 blur-2xl pointer-events-none" />
                          <div className="absolute -bottom-10 -left-10 w-28 h-28 rounded-full bg-[#25f4ee]/20 blur-2xl pointer-events-none" />

                          <div className="flex items-center justify-between relative z-10">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#25f4ee]">
                              PAINEL DE VENDAS • TIKTOK SHOP
                            </span>
                            <TrendingUp className="w-4 h-4 text-[#fe2c55]" />
                          </div>
                          <div className="my-3 relative z-10">
                            <p className="text-xs text-gray-300">
                              Faturamento diário (Sem Estoque)
                            </p>
                            <p className="text-2xl font-extrabold text-white tracking-tight mt-0.5 flex items-center gap-2">
                              <span>+ R$ 1.240,00 / dia</span>
                              <span className="inline-block w-2 h-2 rounded-full bg-[#fe2c55] shadow-[0_0_8px_#fe2c55]" />
                            </p>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-gray-300 border-t border-white/10 pt-2 relative z-10">
                            <span className="text-[#25f4ee] font-medium">
                              Envio direto pelo Agente
                            </span>
                            <span className="text-[#fe2c55] font-semibold">
                              Seller Center
                            </span>
                          </div>
                        </div>
                        </div>
                      )}
                    </div>
                    <div className="px-2 pb-1">
                      <p className="text-[14.5px] leading-relaxed text-gray-800">
                        {item.caption}
                      </p>
                      <div className="flex items-center justify-end mt-1">
                        <span className="text-[11px] text-gray-400 leading-none">
                          {bubble.time}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            if (item.type === "video") {
              return (
                <div key={bubble.id} className="flex justify-start">
                  <VideoMessage
                    mp4Url={item.video.mp4Url}
                    hlsUrl={item.video.hlsUrl}
                    mp3Url={item.video.mp3Url}
                    posterUrl={item.video.posterUrl}
                    previewUrl={item.video.previewUrl}
                    label={item.label}
                    time={bubble.time}
                    onUnmuteClick={() =>
                      trackFunnelEvent("video_unmuted", { stepId: bubble.stepId })
                    }
                    onVideoHalfway={() => {
                      if (waitingMediaBubbleIdRef.current === bubble.id) {
                        setIsTyping(true);
                      }
                    }}
                    onVideoEnded={() => {
                      trackFunnelEvent("video_completed", { stepId: bubble.stepId });
                      setCompletedMedia((prev) => ({
                        ...prev,
                        [bubble.id]: true,
                      }));
                      if (
                        waitingMediaBubbleIdRef.current === bubble.id &&
                        resumeAfterMediaRef.current
                      ) {
                        resumeAfterMediaRef.current();
                      }
                    }}
                  />
                </div>
              );
            }

            if (item.type === "audio") {
              return (
                <div key={bubble.id} className="flex justify-start">
                  <AudioMessage
                    audioUrl={item.audioUrl}
                    senderName={NOME}
                    avatarUrl={AVATAR_URL}
                    time={bubble.time}
                    onPlayAudio={() =>
                      trackFunnelEvent("audio_played", { stepId: bubble.stepId })
                    }
                    onAudioHalfway={() => {
                      if (waitingMediaBubbleIdRef.current === bubble.id) {
                        setIsTyping(true);
                      }
                    }}
                    onAudioEnded={() => {
                      setCompletedMedia((prev) => ({
                        ...prev,
                        [bubble.id]: true,
                      }));
                      if (
                        waitingMediaBubbleIdRef.current === bubble.id &&
                        resumeAfterMediaRef.current
                      ) {
                        resumeAfterMediaRef.current();
                      }
                    }}
                  />
                </div>
              );
            }

            if (item.type === "testimonials") {
              const hasCustomImages = item.images && item.images.length > 0;
              return (
                <div key={bubble.id} className="flex justify-start">
                  <div className="bg-white text-gray-800 rounded-2xl rounded-tl-sm p-2.5 shadow-2xs max-w-[88%] border border-black/5 space-y-2">
                    {hasCustomImages ? (
                      <div className="grid grid-cols-1 gap-2">
                        {item.images.map((imgUrl, idx) => (
                          <img
                            key={idx}
                            src={imgUrl}
                            alt={`Depoimento ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-auto rounded-xl object-contain border border-gray-200"
                          />
                        ))}
                      </div>
                    ) : (
                      /* Placeholders configuráveis (quando DEPOIMENTOS = [] em config.ts) */
                      <div className="space-y-2">
                        {[
                          {
                            author: "Lucas M. • Aluno da Comunidade",
                            quote:
                              "Kaio, fechamos os primeiros 14 dias com R$ 11.480 vendidos no TikTok Shop sem estoque!",
                            metric: "R$ 11.480 em 14 dias",
                          },
                          {
                            author: "Camila R. • Aluna da Comunidade",
                            quote:
                              "Nunca tinha vendido nada online. Fiz a integração com o Agente e hoje saíram 9 pedidos!",
                            metric: "9 vendas no dia",
                          },
                        ].map((depo, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl bg-[#f7faf8] border border-emerald-900/10 p-3"
                          >
                            <div className="flex items-center justify-between text-xs font-bold text-[#0f5c45] mb-1">
                              <span>{depo.author}</span>
                              <span className="text-[11px] font-semibold text-emerald-700">
                                {depo.metric}
                              </span>
                            </div>
                            <p className="text-xs text-gray-700 leading-relaxed italic">
                              “{depo.quote}”
                            </p>
                          </div>
                        ))}
                        <p className="text-[11px] text-gray-400 text-center px-1">
                          Placeholder de depoimentos (adicione 1 a 3 prints em DEPOIMENTOS no config.ts)
                        </p>
                      </div>
                    )}

                    <div className="flex items-center justify-end">
                      <span className="text-[11px] text-gray-400 leading-none">
                        {bubble.time}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }

            return null;
          })}

          {/* Indicador "digitando" (três pontinhos animados) */}
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-white rounded-2xl rounded-tl-sm px-4 py-3 shadow-2xs border border-black/5 flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full bg-gray-400 animate-bounce"
                  style={{ animationDelay: "0ms" }}
                />
                <span
                  className="w-2 h-2 rounded-full bg-gray-400 animate-bounce"
                  style={{ animationDelay: "150ms" }}
                />
                <span
                  className="w-2 h-2 rounded-full bg-gray-400 animate-bounce"
                  style={{ animationDelay: "300ms" }}
                />
              </div>
            </div>
          )}

          <div ref={bottomAnchorRef} />
        </main>

        {/* Rodapé fixo */}
        <footer className="bg-[#f7f9f7] border-t border-gray-200 px-3.5 py-3 shrink-0 z-20 flex flex-col gap-2.5">
          {/* Status / Instrução do rodapé */}
          {!currentStep.isFinal && (
            <p className="text-[11.5px] text-center font-semibold tracking-wide text-[#0f5c45]/75">
              {isWaitingForAudio
                ? "Ouça o áudio até o final para continuar"
                : isWaitingForVideo
                ? "Assista o vídeo até o final para continuar"
                : "Escolha uma resposta para continuar ↓"}
            </p>
          )}

          {/* Botões de resposta da etapa */}
          {showOptions && (
            <div className="flex flex-col gap-2.5">
              {currentStep.options.map((opt, idx) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => handleSelectOption(opt, idx)}
                  className="group w-full bg-gradient-to-b from-white to-[#f9fcfa] hover:from-[#f4fbf7] hover:to-[#eaf6f0] active:scale-[0.985] transition-all border border-[#0f5c45]/15 hover:border-[#0f5c45]/35 rounded-2xl p-2.5 pr-3 flex items-center gap-3 text-left shadow-sm hover:shadow-md shadow-[#0f5c45]/8 cursor-pointer"
                >
                  {renderOptionThumbnail(opt)}
                  <span className="text-[14px] font-bold text-[#0c3f30] group-hover:text-[#0f5c45] leading-snug tracking-[-0.01em] flex-1">
                    {opt.label}
                  </span>
                  <div className="w-7 h-7 rounded-lg bg-[#eef7f3] group-hover:bg-[#0f5c45] text-[#0f5c45] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                    <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Rodapé final — Etapas 9 e 9b */}
          {stepMessagesDone && (currentStep.isFinal === "9" || currentStep.isFinal === "9b") && (
            <div className="flex flex-col gap-3">
              <a
                href={LINK_FORNECEDOR}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackFunnelEvent("cta_clicked", { stepId: currentStepId })}
                className="group w-full p-3.5 rounded-2xl bg-gradient-to-r from-[#0c4f3b] via-[#126b50] to-[#0f5c45] hover:brightness-105 active:scale-[0.985] text-white flex items-center gap-3 shadow-lg shadow-[#0f5c45]/25 ring-1 ring-inset ring-white/15 transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <ExternalLink className="w-5 h-5 text-white" />
                </div>
                <div className="flex flex-col text-left flex-1 min-w-0">
                  <span className="font-bold text-[15px] leading-tight tracking-tight text-white">
                    Acessar Agente
                  </span>
                  <span className="text-[11.5px] text-emerald-100/90 font-medium leading-tight mt-0.5">
                    Ir para a plataforma oficial do Agente
                  </span>
                </div>
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 group-hover:bg-white/20 transition-colors">
                  <ArrowUpRight className="w-4 h-4 text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </div>
              </a>

              <div className="rounded-2xl bg-white border border-[#0f5c45]/12 shadow-sm p-3.5 flex flex-col gap-3 text-center">
                <p className="text-[13px] font-semibold text-gray-800 leading-snug px-1">
                  Acessou o agente? Me chama para começar no projeto.
                </p>

                <a
                  href={getWhatsAppDirectUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackFunnelEvent("cta_clicked", { stepId: currentStepId })}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#1fa855] to-[#25c463] hover:brightness-105 active:scale-[0.985] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-[#1fa855]/25 transition-all"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Chamar no WhatsApp</span>
                </a>

                <p className="text-[11.5px] text-gray-500 leading-relaxed px-1">
                  Me chame no WhatsApp, e envie um print do agente após o cadastro{" "}
                  <strong className="font-semibold text-gray-700">
                    (SÓ CHAME QUANDO TIVER COM O AGENTE CADASTRADO)
                  </strong>
                </p>
              </div>
            </div>
          )}

          {/* Link "← Voltar às opções" */}
          {stepHistory.length > 0 && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleGoBack}
                className="text-xs font-semibold text-[#0f5c45] hover:underline py-0.5 cursor-pointer"
              >
                ← Voltar às opções
              </button>
            </div>
          )}

        </footer>
      </div>
    </div>
  );
}

/* ليلة العزيمة (4–12): اجمعوا مكوّنات القدر قبل نهاية الوقت، وبينكم طفيلي يريد تخريبها */
import { isLocalDev } from "../../core/platform.js";
import { store } from "../../core/storage.js";
import { onlineScreen } from "../../ui/lobby.js";
import { recordRound } from "../../ui/progress.js";
import { hostFeast } from "./host.js";
import { createFeastView } from "./view.js";

const SETTINGS = {
  crashers: { key: "azmCrashers", label: "azm.cBad", values: [1, 2, 3], fallback: 1 },
  minutes: { key: "azmMinutes", label: "azm.cTime", values: [3, 4, 5, 6, 8], fallback: 4 },
  perPlayer: { key: "azmPerPlayer", label: "azm.cPer", values: [4, 6, 8, 10], fallback: 8 },
  meetingSeconds: { key: "azmMeeting", label: "azm.cMeet", values: [30, 45, 60, 90], fallback: 60 },
};

const chosenOptions = () =>
  Object.fromEntries(
    Object.entries(SETTINGS).map(([name, { key, fallback }]) => [name, store.get(key, fallback)]),
  );

function play({ root, room, act, isSolo }) {
  const host = room && hostFeast(room, chosenOptions);
  const view = createFeastView(root, {
    act,
    isHost: Boolean(room),
    onEnd: (win) => setTimeout(() => view.showXp(recordRound("azm", { win, solo: isSolo }))),
  });
  if (isLocalDev) window.feastDebug = { state: () => host?.state(), position: view.position };
  return {
    start: () => host.start(),
    action: (player, action) => host.action(player, action),
    playersChanged() {},
    message(message) {
      if (message.t === "motion") view.receiveMotion(message);
      else if (message.t === "view" && Array.isArray(message.names)) view.receiveView(message);
    },
    redraw: view.redraw,
    back: view.back,
    stop() {
      host?.stop();
      view.dispose();
    },
  };
}

export default onlineScreen({
  id: "azm",
  min: 4,
  max: 12,
  bots: { options: [3, 4, 5, 6, 7, 8, 9], initial: 5 },
  messagesPerSecond: 40,
  settings: () =>
    Object.values(SETTINGS).map(({ key, label, values, fallback }) => ({
      key,
      label,
      fallback,
      options: values.map((value) => ({ value, label: String(value) })),
    })),
  play,
});

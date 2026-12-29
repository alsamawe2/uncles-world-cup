/* الروابط الداخلة:
     ?g=dom&room=CODE   دعوة إلى غرفة (والقديمة ?room=CODE للمافيا)
     ?clan=CODE         دعوة إلى كلان
     ?code= أو ?error=  العودة من صفحة Google
     #quiz              شاشة بعينها */
import { HOME } from "../core/router.js";
import { ROOM_GAMES } from "../games/registry.js";
import { hasScreen } from "./screens.js";

/** @returns {{screen: string, intent: object}} */
export function readLink() {
  const params = new URLSearchParams(location.search);
  const room = params.get("room");
  const game = params.get("g") ?? "mafia";
  if (room && ROOM_GAMES.includes(game)) return { screen: game, intent: { join: room } };
  if (params.has("clan")) return { screen: "acct", intent: { clan: params.get("clan") } };
  if (params.has("code")) return { screen: "acct", intent: {} };
  if (params.has("error")) {
    return {
      screen: "acct",
      intent: { signInError: params.get("error_description") ?? params.get("error") },
    };
  }
  const id = location.hash.slice(1);
  return { screen: hasScreen(id) ? id : HOME, intent: {} };
}

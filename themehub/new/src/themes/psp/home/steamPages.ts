// Steam's own pages, opened from the menu.
import { Navigation } from "@decky/ui";

/** Steam's own page: openSteam() shows ThemeHub's page of that name in its place. */
export const steamPage = (route: string) => { try { Navigation.Navigate(route); } catch (e) { console.error("[DeckHomeThemes] Steam page", e); } };
export const openArtwork = (appid: number) => { try { Navigation.Navigate(`/steamgriddb/${appid}`); } catch (e) { console.error("[DeckHomeThemes] SteamGridDB", e); } };

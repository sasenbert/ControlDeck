using ControlDeck.Deck;
using ControlDeck.Integrations.Discord;
using ControlDeck.Integrations.Obs;
using ControlDeck.Integrations.Spotify;
using ControlDeck.Integrations.SystemActions;
using ControlDeck.Localization;

namespace ControlDeck.Integrations;

internal static class ActionSetup
{
    // Configuration checks must also work offline and never perform I/O.
    internal static LocalizedError? Check(DeckKey key)
    {
        if (ActionCatalog.Find(key.Action)?.HasArgument != true) return null;
        var value = key.Argument.Trim();
        try
        {
            switch (key.Action)
            {
                case "discord.voiceChannel":
                case "discord.textChannel":
                    DiscordActions.ChannelLink(value);
                    break;
                case "discord.server":
                    DiscordActions.InviteCode(value);
                    break;
                case "audio.set":
                case "discord.volumeSet":
                    if (!int.TryParse(value, out var level) || level is < 0 or > 100) return new("error.audioLevel");
                    break;
                case "spotify.volume":
                    if (!int.TryParse(value, out var volume) || volume is < -100 or > 100) return new("spotify.volume");
                    break;
                case "spotify.sleep":
                    if (value != "0" && (!int.TryParse(value, out var minutes) || minutes is < 1 or > 1440))
                        return new("spotify.minutes");
                    break;
                case "spotify.collection":
                case "spotify.search":
                    SpotifyPlayer.BuildUri(key);
                    break;
                case "system.hotkey":
                    WindowsActions.ParseChord(value);
                    break;
                case "system.macro":
                    WindowsActions.ParseMacro(value);
                    break;
                case "system.program":
                case "system.file":
                    WindowsActions.RequireLocalPath(value);
                    if (key.Action == "system.program" && !value.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
                        return new("error.program");
                    break;
                case "system.web":
                    if (!Uri.TryCreate(value, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https"))
                        return new("error.web");
                    break;
                default:
                    if (ObsActionOptions.For(key.Action).Length > 0) ObsActionOptions.Required(key.Action, value);
                    break;
            }
            return null;
        }
        catch (LocalizedError error) { return error; }
        catch (System.Text.Json.JsonException) { return new("obs.configureFirst"); }
    }
}

using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using ControlDeck.Deck;
using ControlDeck.Localization;

namespace ControlDeck.Integrations.Discord;

internal sealed class DiscordOAuth(string directory)
{
    internal const string ClientId = "1583070596084797512";
    internal static readonly string[] Scopes = ["rpc", "rpc.voice.read", "rpc.voice.write"];
    private const string Redirect = "http://127.0.0.1/callback";
    private readonly string path = Path.Combine(directory, "discord.oauth.dpapi");
    private static readonly HttpClient Http = new(new HttpClientHandler { AllowAutoRedirect = false })
        { Timeout = TimeSpan.FromSeconds(12) };
    internal sealed record Grant(string Access, string Refresh, DateTimeOffset Expires);
    private Grant? current;

    internal bool Linked => File.Exists(path);
    internal bool Expiring => current != null && current.Expires <= DateTimeOffset.UtcNow.AddMinutes(2);

    internal async Task<string> Authenticate(DiscordPipe pipe, Grant? cached, CancellationToken cancel)
    {
        async Task<string> SignIn(Grant grant)
        {
            var auth = await pipe.Call("AUTHENTICATE", new { access_token = grant.Access }, cancel);
            var scopes = auth.GetProperty("scopes").EnumerateArray().Select(s => s.GetString()).ToHashSet();
            if (!Scopes.All(scopes.Contains)) throw new LocalizedError("discord.permissions");
            if (auth.GetProperty("application").GetProperty("id").GetString() != ClientId)
                throw new LocalizedError("discord.reconnect");
            var username = auth.GetProperty("user").GetProperty("username").GetString();
            if (string.IsNullOrWhiteSpace(username)) throw new InvalidDataException();
            return username;
        }

        if (cached == null)
        {
            var grant = await Authorize(pipe, cancel);
            var username = await SignIn(grant);
            Save(grant);
            return username;
        }
        if (!Expiring)
        {
            try { return await SignIn(cached); }
            // Discord may reject a cached token before its advertised expiry.
            catch (LocalizedError ex) when (ex.Key == "discord.reconnect" && ex.Arguments is [4009]) { }
        }
        return await SignIn(await Refresh(cached.Refresh, cancel));
    }

    private async Task<Grant> Authorize(DiscordPipe pipe, CancellationToken cancel)
    {
        var verifier = Base64Url(RandomNumberGenerator.GetBytes(32));
        var challenge = Base64Url(SHA256.HashData(Encoding.ASCII.GetBytes(verifier)));
        var result = await pipe.Call("AUTHORIZE", new
        {
            client_id = ClientId, scope = Scopes, response_type = "code", prompt = "consent",
            code_challenge_method = "S256", code_challenge = challenge
        }, cancel);
        return await Exchange(new()
        {
            ["grant_type"] = "authorization_code", ["code"] = result.GetProperty("code").GetString()!,
            ["redirect_uri"] = Redirect, ["code_verifier"] = verifier
        }, cancel);
    }

    internal Grant Load()
    {
        if (current == null)
        {
            if (!Linked) throw new LocalizedError("discord.connectFirst");
            try { current = JsonSerializer.Deserialize<Grant>(LocalStore.Unprotect(File.ReadAllBytes(path))); }
            catch (Exception ex) when (ex is CryptographicException or JsonException)
            {
                throw new LocalizedError("discord.reconnect");
            }
        }
        if (string.IsNullOrWhiteSpace(current?.Access)) throw new LocalizedError("discord.reconnect");
        return current;
    }

    private async Task<Grant> Refresh(string refresh, CancellationToken cancel)
    {
        if (string.IsNullOrWhiteSpace(refresh)) throw new LocalizedError("discord.reconnect");
        var grant = await Exchange(new() { ["grant_type"] = "refresh_token", ["refresh_token"] = refresh }, cancel);
        // A refresh may rotate the token even if the IPC connection drops immediately afterwards.
        Save(grant);
        return grant;
    }

    private static async Task<Grant> Exchange(Dictionary<string, string> fields, CancellationToken cancel)
    {
        fields["client_id"] = ClientId;
        using var content = new FormUrlEncodedContent(fields);
        using var response = await Http.PostAsync("https://discord.com/api/oauth2/token", content, cancel);
        if (!response.IsSuccessStatusCode)
        {
            if (response.StatusCode == System.Net.HttpStatusCode.BadRequest && fields.ContainsKey("refresh_token"))
            {
                using var failure = JsonDocument.Parse(await response.Content.ReadAsByteArrayAsync(cancel));
                if (failure.RootElement.TryGetProperty("error", out var error) && error.GetString() == "invalid_grant")
                    throw new LocalizedError("discord.reconnect");
            }
            throw new LocalizedError(fields.ContainsKey("code") ? "discord.exchange" : "discord.failed");
        }
        using var doc = JsonDocument.Parse(await response.Content.ReadAsByteArrayAsync(cancel));
        var data = doc.RootElement;
        var access = data.GetProperty("access_token").GetString();
        var expires = data.GetProperty("expires_in").GetInt32();
        if (string.IsNullOrWhiteSpace(access) || expires <= 0) throw new InvalidDataException();
        return new Grant(access,
            data.TryGetProperty("refresh_token", out var refresh) && !string.IsNullOrWhiteSpace(refresh.GetString())
                ? refresh.GetString()! : fields.GetValueOrDefault("refresh_token", ""),
            DateTimeOffset.UtcNow.AddSeconds(expires));
    }

    private void Save(Grant grant)
    {
        LocalStore.WriteAtomic(path, LocalStore.Protect(JsonSerializer.SerializeToUtf8Bytes(grant)));
        current = grant;
    }

    internal void Forget()
    {
        current = null;
        File.Delete(path);
        File.Delete(path + ".tmp");
    }

    private static string Base64Url(byte[] bytes) =>
        Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
}

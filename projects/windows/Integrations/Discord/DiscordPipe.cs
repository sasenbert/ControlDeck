using System.Buffers.Binary;
using System.IO.Pipes;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text.Json;
using ControlDeck.Localization;
using Microsoft.Win32.SafeHandles;

namespace ControlDeck.Integrations.Discord;

// The session serializes requests. Read through unrelated events and reply to control frames.
internal sealed class DiscordPipe(NamedPipeClientStream stream) : IDisposable
{
    internal static async Task<DiscordPipe> Connect(CancellationToken cancel)
    {
        var failure = "discord.offline";
        for (var i = 0; i < 10; i++)
        {
            var pipe = new NamedPipeClientStream(".", $"discord-ipc-{i}", PipeDirection.InOut,
                PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly, TokenImpersonationLevel.Identification);
            try
            {
                await pipe.ConnectAsync(80, cancel);
                if (!GetNamedPipeServerProcessId(pipe.SafePipeHandle, out var pid) ||
                    !DiscordActions.ProcessIds().Contains(pid) || !DiscordPublisher.Trusted(pid))
                    throw new LocalizedError("discord.untrusted");
                using var handshake = CancellationTokenSource.CreateLinkedTokenSource(cancel);
                handshake.CancelAfter(TimeSpan.FromSeconds(2));
                var session = new DiscordPipe(pipe);
                await session.Write(0, JsonSerializer.SerializeToUtf8Bytes(new { v = 1, client_id = DiscordOAuth.ClientId }), handshake.Token);
                var ready = await session.Read(handshake.Token);
                if (!ready.TryGetProperty("evt", out var evt) || evt.GetString() != "READY")
                    throw new LocalizedError("discord.handshake");
                return session;
            }
            // A restarting client can still own a stale slot while the new client is ready on another.
            catch (TimeoutException) { }
            catch (OperationCanceledException) when (!cancel.IsCancellationRequested) { failure = "discord.timeout"; }
            catch (LocalizedError ex) { failure = ex.Key; }
            catch (UnauthorizedAccessException) { failure = "discord.untrusted"; }
            catch (Exception ex) when (ex is IOException or InvalidDataException or JsonException or
                ArgumentException or InvalidOperationException or System.ComponentModel.Win32Exception)
            {
                failure = "discord.failed";
            }
            catch { pipe.Dispose(); throw; }
            pipe.Dispose();
        }
        throw new LocalizedError(failure);
    }

    internal async Task<JsonElement> Call(string cmd, object args, CancellationToken cancel)
    {
        var nonce = Guid.NewGuid().ToString("N");
        await Write(1, JsonSerializer.SerializeToUtf8Bytes(new { cmd, args, nonce }), cancel);
        while (true)
        {
            var reply = await Read(cancel);
            if (!reply.TryGetProperty("nonce", out var id) || id.GetString() != nonce) continue;
            var data = reply.GetProperty("data");
            if (reply.TryGetProperty("evt", out var evt) && evt.GetString() == "ERROR")
            {
                throw CommandError(cmd, data);
            }
            if (reply.GetProperty("cmd").GetString() != cmd) throw new InvalidDataException();
            return data;
        }
    }

    internal static LocalizedError CommandError(string command, JsonElement data)
    {
        if (data.ValueKind != JsonValueKind.Object || !data.TryGetProperty("code", out var number) ||
            number.ValueKind != JsonValueKind.Number || !number.TryGetInt32(out var code))
            return new("discord.failed");

        // Never forward raw OAuth responses or account details to the editor.
        var oauth = data.TryGetProperty("error", out var error) && error.ValueKind == JsonValueKind.String
            ? error.GetString() : null;
        return new LocalizedError(code switch
        {
            4006 when command == "AUTHORIZE" => "discord.accessRestricted",
            4006 => "discord.permissions",
            4007 => "discord.invalidClient",
            4008 => "discord.invalidOrigin",
            4009 => "discord.reconnect",
            4010 => "discord.invalidUser",
            5000 when oauth == "invalid_scope" => "discord.invalidScope",
            5000 when oauth == "access_denied" => "discord.accessDenied",
            5003 => "discord.leaveFirst",
            _ when command == "AUTHORIZE" => "discord.denied",
            _ when command == "AUTHENTICATE" => "discord.authenticationFailed",
            _ => "discord.rpcError"
        }, code);
    }

    private async Task Write(int op, byte[] payload, CancellationToken cancel)
    {
        var frame = new byte[payload.Length + 8];
        BinaryPrimitives.WriteInt32LittleEndian(frame, op);
        BinaryPrimitives.WriteInt32LittleEndian(frame.AsSpan(4), payload.Length);
        payload.CopyTo(frame, 8);
        await stream.WriteAsync(frame, cancel);
    }

    private async Task<JsonElement> Read(CancellationToken cancel)
    {
        var header = new byte[8];
        while (true)
        {
            await stream.ReadExactlyAsync(header, cancel);
            var op = BinaryPrimitives.ReadInt32LittleEndian(header);
            var length = BinaryPrimitives.ReadInt32LittleEndian(header.AsSpan(4));
            if (length is < 0 or > 4194304) throw new InvalidDataException();
            var payload = new byte[length];
            await stream.ReadExactlyAsync(payload, cancel);
            if (op == 3) { await Write(4, payload, cancel); continue; }
            if (op == 4) continue;
            if (op != 1) throw new IOException();
            return JsonSerializer.Deserialize<JsonElement>(payload);
        }
    }

    public void Dispose() => stream.Dispose();

    [DllImport("kernel32.dll")]
    private static extern bool GetNamedPipeServerProcessId(SafePipeHandle pipe, out uint pid);
}

using System.Text.Json;
using System.Text.Json.Serialization;
using ControlDeck.Localization;
using ControlDeck.Networking;

namespace ControlDeck.Deck;

// Only portable deck data belongs here. Never serialize LocalData into an exchange file.
internal sealed record ProfileArchive(int Version, string Selected, DeckProfile[] Profiles)
{
    private const int CurrentVersion = 1;
    private const int MaxBytes = 64 * 1024 * 1024;
    private static readonly JsonSerializerOptions Options = new(LocalStore.Json)
    {
        MaxDepth = 8,
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
        AllowDuplicateProperties = false
    };

    internal static void Export(string path, DeckProfile selected, DeckProfile[] profiles)
    {
        var archive = new ProfileArchive(CurrentVersion, selected.Id, profiles);
        var bytes = JsonSerializer.SerializeToUtf8Bytes(archive, Options);
        if (bytes.Length > MaxBytes) throw new LocalizedError("error.profileSize");
        var temp = Path.Combine(Path.GetDirectoryName(path)!, Path.GetRandomFileName());
        var stream = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None);
        try
        {
            using (stream)
            {
                stream.Write(bytes);
                stream.Flush(true);
            }
            File.Move(temp, path, overwrite: true);
        }
        finally { File.Delete(temp); }
    }

    internal static ProfileArchive Read(string path)
    {
        using var stream = File.OpenRead(path);
        if (stream.Length > MaxBytes) throw new LocalizedError("error.profileSize");
        var bytes = new byte[stream.Length];
        stream.ReadExactly(bytes);
        // Reject huge arrays of tiny objects before allocating the model.
        var reader = new Utf8JsonReader(bytes);
        var entries = 0;
        while (reader.Read())
            if (reader.CurrentDepth is 2 or 4 or 6 && reader.TokenType is JsonTokenType.StartObject or JsonTokenType.Null &&
                ++entries > 3 * DeckServer.MaxTileCount)
                throw new JsonException();

        var archive = JsonSerializer.Deserialize<ProfileArchive>(bytes, Options) ?? throw new JsonException();
        if (archive.Version != CurrentVersion || archive.Profiles is not { Length: > 0 }) throw new JsonException();
        var ids = new HashSet<string>();
        var tiles = 0;
        foreach (var profile in archive.Profiles)
        {
            if (profile == null || !Guid.TryParseExact(profile.Id, "N", out _) || !ids.Add(profile.Id) ||
                string.IsNullOrWhiteSpace(profile.Name) || profile.Name.Length > 40 ||
                profile.NameKey is not (null or "deck.profileDefault") || profile.Pages is not { Length: > 0 })
                throw new JsonException();
            var pages = new HashSet<string>();
            foreach (var page in profile.Pages)
            {
                if (page == null || !Guid.TryParseExact(page.Id, "N", out _) || !pages.Add(page.Id) ||
                    string.IsNullOrWhiteSpace(page.Name) || page.Name.Length > 40 ||
                    page.NameKey is not (null or "" or "deck.pageDefault") ||
                    !DeckPage.ValidLayout(page.Columns, page.TilesPerScreen) || page.Keys is not { Length: > 0 })
                    throw new JsonException();
                tiles += page.ScreenCount * page.WireTilesPerScreen;
                if (tiles > DeckServer.MaxTileCount) throw new LocalizedError("error.deckSize");
                foreach (var key in page.Keys)
                {
                    if (key == null || key.Action == null || (key.Action != "" && ActionCatalog.Find(key.Action) == null) ||
                        key.Label is not { Length: <= 40 } || key.Icon is not { Length: <= 100 } ||
                        key.Argument is not { Length: <= 32768 } || key.IconSize is < 60 or > 160 ||
                        !ThemeColors.TryHex(key.Color, out _) ||
                        (key.IconColor != null && !ThemeColors.TryHex(key.IconColor, out _)))
                        throw new JsonException();
                }
            }
            if (profile.Pages.All(p => p.IsFolder)) throw new JsonException();
        }
        if (!ids.Contains(archive.Selected)) throw new JsonException();
        return archive;
    }

    internal (ProfileArchive Archive, int Missing) AsCopies(DeckProfile[] existing)
    {
        var names = existing.Select(p => p.DisplayName).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var nextSuffix = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        var targets = existing.ToDictionary(p => p.Id, p => p.Id);
        foreach (var profile in Profiles) targets[profile.Id] = Guid.NewGuid().ToString("N");
        int missing = 0;

        DeckProfile Copy(DeckProfile profile)
        {
            var name = profile.DisplayName;
            while (!names.Add(name))
            {
                var n = nextSuffix.GetValueOrDefault(profile.DisplayName, 2);
                nextSuffix[profile.DisplayName] = n + 1;
                var suffix = $" ({n})";
                var length = Math.Min(profile.DisplayName.Length, 40 - suffix.Length);
                if (char.IsHighSurrogate(profile.DisplayName[length - 1])) length--;
                name = profile.DisplayName[..length] + suffix;
            }
            var pages = profile.Pages.ToDictionary(p => p.Id, p => p with { Id = Guid.NewGuid().ToString("N") });
            var screens = new Dictionary<string, string>();
            var folders = new Dictionary<string, string>();
            foreach (var page in profile.Pages)
            {
                var copy = pages[page.Id];
                if (page.IsFolder) folders.Add(page.Id, copy.Id);
                else for (int i = 0; i < page.ScreenCount; i++) screens.Add(page.ScreenId(i), copy.ScreenId(i));
            }

            DeckKey Remap(DeckKey key)
            {
                var map = key.Action switch
                {
                    NavigationActions.Profile => targets,
                    NavigationActions.Folder => folders,
                    NavigationActions.GoTo => screens,
                    _ => null
                };
                if (map == null || key.Argument.Length == 0) return key;
                if (map.TryGetValue(key.Argument, out var id)) return key with { Argument = id };
                missing++;
                return key with { Argument = "" };
            }

            return profile with
            {
                Id = targets[profile.Id],
                Name = name,
                NameKey = name == profile.DisplayName ? profile.NameKey : null,
                Pages = profile.Pages.Select(p => pages[p.Id] with { Keys = p.Keys.Select(Remap).ToArray() }).ToArray()
            };
        }

        return (new(CurrentVersion, targets[Selected], Profiles.Select(Copy).ToArray()), missing);
    }
}

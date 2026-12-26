using ControlDeck.Deck;
using ControlDeck.Localization;

namespace ControlDeck.Editor;

public sealed partial class EditorViewModel
{
    private async Task ExportProfiles(bool all)
    {
        if (!SaveDraft()) return;
        DeckProfile[] profiles = all ? store.Data.Profiles : [profile];
        var selected = profile;
        try
        {
            if (await dialogs.PickProfiles(true) is not { } path) return;
            await Task.Run(() => ProfileArchive.Export(path, selected, profiles));
            EditStatus = Strings.Format("deck.exported", profiles.Length);
        }
        catch (LocalizedError) { throw; }
        catch (Exception) { throw new LocalizedError("error.profileWrite"); }
    }

    private async Task ImportProfiles()
    {
        if (!SaveDraft()) return;
        ProfileArchive archive;
        int missing;
        try
        {
            if (await dialogs.PickProfiles(false) is not { } path) return;
            var existing = store.Data.Profiles;
            (archive, missing) = await Task.Run(async () =>
            {
                var source = ProfileArchive.Read(path);
                var images = source.Profiles.SelectMany(p => p.Pages).SelectMany(p => p.Keys)
                    .Select(k => k.Image).OfType<string>().Distinct();
                foreach (var image in images) await DeckImages.ValidateThumbnail(image);
                return source.AsCopies(existing);
            });
        }
        catch (LocalizedError) { throw; }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            throw new LocalizedError("error.profileRead");
        }
        catch (Exception) { throw new LocalizedError("error.profileFile"); }

        var count = archive.Profiles.Length;
        var empty = new DeckKey();
        var buttons = archive.Profiles.SelectMany(p => p.Pages).Sum(p => p.Keys.Count(k => k != empty));
        var message = Strings.Format("deck.importConfirm", count, buttons);
        if (missing > 0) message += "\n\n" + Strings.Format("deck.missingLinks", missing);
        if (!await dialogs.ConfirmImport(message)) return;
        if (!SaveProfiles([.. store.Data.Profiles, .. archive.Profiles])) return;
        Navigate(archive.Selected);
        EditStatus = Strings.Format("deck.imported", count);
    }
}

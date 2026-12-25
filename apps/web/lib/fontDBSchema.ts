import Dexie, { type Table } from 'dexie';
import type { AppSetting, LibraryFontEntry, NameRecording, PickedSound, SaberBackup, StoredFont, StoredLibraryHandle, UserPreset } from './fontDB';

// ─── Database definition ───

export class KyberStationDB extends Dexie {
  fonts!: Table<StoredFont, string>;
  settings!: Table<AppSetting, string>;
  userPresets!: Table<UserPreset, string>;
  libraryHandles!: Table<StoredLibraryHandle, string>;
  libraryFonts!: Table<LibraryFontEntry, string>;
  pickedSounds!: Table<PickedSound, string>;
  nameRecordings!: Table<NameRecording, string>;
  saberBackups!: Table<SaberBackup, string>;

  constructor() {
    super('kyberstation-fonts');
    this.version(1).stores({
      fonts: 'name',
      settings: 'key',
    });
    this.version(2).stores({
      fonts: 'name',
      settings: 'key',
      userPresets: 'id, name, createdAt, updatedAt',
    });
    this.version(3).stores({
      fonts: 'name',
      settings: 'key',
      userPresets: 'id, name, createdAt, updatedAt',
      libraryHandles: 'id',
      libraryFonts: 'name',
    });
    this.version(4).stores({ pickedSounds: 'id' });
    this.version(5).stores({ nameRecordings: 'id, savedAt' });
    this.version(6).stores({ saberBackups: 'saber, savedAt' });
  }
}

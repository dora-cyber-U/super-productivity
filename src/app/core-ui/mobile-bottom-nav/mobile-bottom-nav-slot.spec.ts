import { DEFAULT_GLOBAL_CONFIG } from '../../features/config/default-global-config.const';
import { AppFeaturesConfig } from '../../features/config/global-config.model';
import { LS } from '../../core/persistence/storage-keys.const';
import { PluginMenuEntryCfg } from '../../plugins/plugin-api.model';
import {
  BOTTOM_NAV_SLOT_OPTIONS,
  BottomNavSlotOption,
  getAvailableBottomNavSlotOptions,
  isBottomNavSlotActive,
  readStoredBottomNavSlot,
  resolveBottomNavSlot,
  writeStoredBottomNavSlot,
} from './mobile-bottom-nav-slot';

describe('mobile bottom nav slot', () => {
  const features = (over: Partial<AppFeaturesConfig> = {}): AppFeaturesConfig => ({
    ...DEFAULT_GLOBAL_CONFIG.appFeatures,
    ...over,
  });

  describe('resolveBottomNavSlot', () => {
    it('defaults to Inbox when nothing is stored', () => {
      expect(resolveBottomNavSlot(null, features())?.id).toBe('inbox');
    });

    BOTTOM_NAV_SLOT_OPTIONS.forEach((option) => {
      it(`resolves the stored "${option.id}" option`, () => {
        expect(resolveBottomNavSlot(option.id, features())).toBe(option);
      });
    });

    it('falls back to Inbox for an unknown stored value', () => {
      expect(resolveBottomNavSlot('nonsense', features())?.id).toBe('inbox');
      expect(resolveBottomNavSlot('', features())?.id).toBe('inbox');
    });

    it('falls back to Inbox when the stored option is disabled', () => {
      expect(
        resolveBottomNavSlot('boards', features({ isBoardsEnabled: false }))?.id,
      ).toBe('inbox');
      expect(resolveBottomNavSlot('schedule', features())?.id).toBe('inbox');
      expect(
        resolveBottomNavSlot('search', features({ isSearchEnabled: false }))?.id,
      ).toBe('inbox');
    });

    it('keeps an enabled choice', () => {
      expect(resolveBottomNavSlot('inbox', features())?.id).toBe('inbox');
    });

    it('falls back to Inbox when a stored planner slot is gone', () => {
      expect(resolveBottomNavSlot(null, features())?.id).toBe('inbox');
      expect(resolveBottomNavSlot('planner', features())?.id).toBe('inbox');
    });
  });

  describe('getAvailableBottomNavSlotOptions', () => {
    it('offers every option by default', () => {
      expect(getAvailableBottomNavSlotOptions(features()).map((o) => o.id)).toEqual([
        'inbox',
        'boards',
        'search',
      ]);
    });

    it('leaves out options whose feature is disabled, but always offers Inbox', () => {
      const ids = getAvailableBottomNavSlotOptions(
        features({
          isPlannerEnabled: false,
          isBoardsEnabled: false,
          isSchedulerEnabled: false,
          isSearchEnabled: false,
        }),
      ).map((o) => o.id);
      expect(ids).toEqual(['inbox']);
    });
  });

  describe('views', () => {
    const views = [
      { id: 'v1', title: 'Week focus', cols: 1 },
      { id: 'v2', title: 'Kanban', cols: 3 },
    ];

    it('offers each view in place of the generic Views entry', () => {
      const options = getAvailableBottomNavSlotOptions(features(), { views });
      expect(options.map((o) => o.id)).toEqual(['inbox', 'view:v1', 'view:v2', 'search']);
      const kanban = options[2];
      expect(kanban.kind === 'route' && kanban.route).toBe('/boards/v2');
      expect(kanban.kind === 'route' && kanban.labelKey).toBe('Kanban');
      expect(kanban.icon).toBe('view_kanban');
      expect(options[1].icon).toBe('view_list');
    });

    it('resolves a pinned view', () => {
      expect(resolveBottomNavSlot('view:v2', features(), { views })?.id).toBe('view:v2');
    });

    it('opens the last view for a stored generic entry or a deleted view', () => {
      expect(resolveBottomNavSlot('boards', features(), { views })?.id).toBe('boards');
      expect(resolveBottomNavSlot('view:gone', features(), { views })?.id).toBe('boards');
    });

    it('falls back to Inbox when Views are disabled', () => {
      const off = features({ isBoardsEnabled: false });
      expect(resolveBottomNavSlot('view:v1', off, { views })?.id).toBe('inbox');
      expect(getAvailableBottomNavSlotOptions(off, { views }).map((o) => o.id)).toEqual([
        'inbox',
        'search',
      ]);
    });
  });

  describe('plugin entries', () => {
    const entry = (pluginId: string, label: string): PluginMenuEntryCfg => ({
      pluginId,
      label,
      onClick: () => undefined,
    });
    const entries = [
      entry('p1', 'Doc Mode'),
      entry('p1', 'Other'),
      entry('p2', 'Kanban'),
    ];

    it('offers every registered entry after the built-in options', () => {
      const ids = getAvailableBottomNavSlotOptions(features(), {
        pluginEntries: entries,
      }).map((o) => o.id);
      expect(ids.slice(3)).toEqual([
        'plugin:p1:Doc Mode',
        'plugin:p1:Other',
        'plugin:p2:Kanban',
      ]);
    });

    it('resolves a stored entry, with a fallback icon', () => {
      const slot = resolveBottomNavSlot('plugin:p2:Kanban', features(), {
        pluginEntries: entries,
      });
      expect(slot?.kind).toBe('plugin');
      expect(slot?.icon).toBe('extension');
      expect(slot?.kind === 'plugin' && slot.pluginId).toBe('p2');
    });

    it("falls back to the plugin's first entry when the label changed", () => {
      expect(
        resolveBottomNavSlot('plugin:p1:Renamed', features(), { pluginEntries: entries })
          ?.id,
      ).toBe('plugin:p1:Doc Mode');
    });

    it('falls back to Inbox while the plugin is not (yet) registered', () => {
      expect(
        resolveBottomNavSlot('plugin:p3:Gone', features(), { pluginEntries: entries })
          ?.id,
      ).toBe('inbox');
      expect(
        resolveBottomNavSlot('plugin:p1:Doc Mode', features(), { pluginEntries: [] })?.id,
      ).toBe('inbox');
    });
  });

  describe('isBottomNavSlotActive', () => {
    const route = (id: string): BottomNavSlotOption =>
      BOTTOM_NAV_SLOT_OPTIONS.find((o) => o.id === id)!;
    const plugin: BottomNavSlotOption = {
      kind: 'plugin',
      id: 'plugin:p1:Doc Mode',
      pluginId: 'p1',
      label: 'Doc Mode',
      icon: 'extension',
      onClick: () => undefined,
    };

    it('is active on the slot route and below it', () => {
      expect(isBottomNavSlotActive(route('search'), '/search')).toBe(true);
      expect(isBottomNavSlotActive(route('inbox'), '/project/INBOX_PROJECT/tasks')).toBe(
        true,
      );
      expect(isBottomNavSlotActive(plugin, '/plugins/p1/index')).toBe(true);
    });

    it('is not active on a sibling route that shares the prefix', () => {
      expect(isBottomNavSlotActive(route('search'), '/search-extra')).toBe(false);
      expect(isBottomNavSlotActive(plugin, '/plugins/p12/index')).toBe(false);
    });

    it('is not active without a slot', () => {
      expect(isBottomNavSlotActive(null, '/planner')).toBe(false);
    });
  });

  describe('persistence', () => {
    afterEach(() => localStorage.removeItem(LS.BOTTOM_NAV_SLOT));

    it('round-trips the choice through localStorage', () => {
      expect(readStoredBottomNavSlot()).toBeNull();
      writeStoredBottomNavSlot('inbox');
      expect(localStorage.getItem(LS.BOTTOM_NAV_SLOT)).toBe('inbox');
      expect(readStoredBottomNavSlot()).toBe('inbox');
    });

    it('survives storage that throws', () => {
      spyOn(Storage.prototype, 'getItem').and.throwError('denied');
      spyOn(Storage.prototype, 'setItem').and.throwError('denied');
      expect(readStoredBottomNavSlot()).toBeNull();
      expect(() => writeStoredBottomNavSlot('inbox')).not.toThrow();
    });
  });
});

import {
  CALENDAR_PANEL_MAX_WIDTH_PX,
  CALENDAR_PANEL_MIN_WIDTH_PX,
  CALENDAR_PANEL_WIDTH_PX,
  clampCalendarPanelWidth,
} from './calendar-panel.const';

describe('clampCalendarPanelWidth', () => {
  it('keeps a width inside the min/max bounds', () => {
    expect(clampCalendarPanelWidth(340)).toBe(340);
  });

  it('raises values below the minimum so the column cannot disappear', () => {
    expect(clampCalendarPanelWidth(80)).toBe(CALENDAR_PANEL_MIN_WIDTH_PX);
  });

  it('caps values above the maximum', () => {
    expect(clampCalendarPanelWidth(2000)).toBe(CALENDAR_PANEL_MAX_WIDTH_PX);
  });

  it('honours a tighter max from the current layout', () => {
    expect(clampCalendarPanelWidth(500, 300)).toBe(300);
  });

  it('falls back to the default when the value is not a number', () => {
    expect(clampCalendarPanelWidth(Number.NaN)).toBe(CALENDAR_PANEL_WIDTH_PX);
  });
});

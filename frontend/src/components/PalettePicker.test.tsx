import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PaletteMenu, PalettePicker } from './PalettePicker';
import { KEYS } from '../utils/storage';

describe('PalettePicker', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.palette;
    delete document.documentElement.dataset.motion;
  });

  it('marks the default palette as picked', () => {
    render(<PalettePicker />);
    expect(screen.getByRole('button', { name: 'Сумерки' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('applies and remembers the picked palette', async () => {
    const user = userEvent.setup();
    render(<PalettePicker />);

    await user.click(screen.getByRole('button', { name: 'День' }));
    expect(document.documentElement.dataset.palette).toBe('day');
    expect(localStorage.getItem(KEYS.palette)).toBe('day');
    expect(screen.getByRole('button', { name: 'День' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Сумерки' }));
    expect(document.documentElement.dataset.palette).toBeUndefined();
    expect(localStorage.getItem(KEYS.palette)).toBe('dusk');
  });

  it('marks the palette the page shows and ignores unknown ids', () => {
    document.documentElement.dataset.palette = 'cherry';
    const { unmount } = render(<PalettePicker />);
    expect(screen.getByRole('button', { name: 'Вишня' })).toHaveAttribute('aria-pressed', 'true');
    unmount();

    document.documentElement.dataset.palette = 'neon';
    render(<PalettePicker />);
    expect(screen.getByRole('button', { name: 'Сумерки' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('turns animations off and back on from the menu', async () => {
    const user = userEvent.setup();
    render(<PaletteMenu />);
    await user.click(screen.getByRole('button', { name: 'Оформление' }));

    const motion = screen.getByRole('switch', { name: 'Анимации' });
    expect(motion).toHaveAttribute('aria-checked', 'true');
    await user.click(motion);
    expect(document.documentElement.dataset.motion).toBe('off');
    expect(localStorage.getItem(KEYS.motion)).toBe('off');

    await user.click(motion);
    expect(document.documentElement.dataset.motion).toBeUndefined();
    expect(localStorage.getItem(KEYS.motion)).toBe('on');
  });
});

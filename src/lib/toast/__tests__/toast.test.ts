import { AccessibilityInfo } from 'react-native';
import Toast from 'react-native-toast-message';

import { showToast, toastDuration } from '../toast';

describe('toasts', () => {
  it('keeps errors and long messages up a little longer', () => {
    expect(toastDuration('error')).toBeGreaterThan(toastDuration('success'));
    expect(toastDuration('info', 'x'.repeat(100))).toBeGreaterThan(toastDuration('info', 'short'));
  });

  it('shows the toast and announces it to screen readers', () => {
    const show = jest.spyOn(Toast, 'show').mockImplementation(() => {});
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    showToast({ type: 'error', title: 'Couldn’t sign you in', message: 'Wrong email or password.' });
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ type: 'error', text1: 'Couldn’t sign you in' }));
    expect(announce).toHaveBeenCalledWith('Couldn’t sign you in. Wrong email or password.');
  });
});

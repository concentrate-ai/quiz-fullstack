import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Chatbot } from './chatbot';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: { chat: vi.fn() },
}));

describe('Chatbot', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens from the launcher button', async () => {
    render(<Chatbot />);
    expect(screen.queryByText(/Portal Assistant/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Open assistant'));
    expect(screen.getByText('Portal Assistant')).toBeInTheDocument();
    expect(screen.getByText(/Ask me anything/)).toBeInTheDocument();
  });

  it('sends a message and renders the assistant reply', async () => {
    vi.mocked(api.chat).mockResolvedValue({
      answer: 'You have two graded assignments.',
      grounded: true,
    });

    render(<Chatbot />);
    await userEvent.click(screen.getByLabelText('Open assistant'));
    await userEvent.type(screen.getByLabelText('Message'), 'How am I doing?');
    await userEvent.click(screen.getByLabelText('Send message'));

    expect(api.chat).toHaveBeenCalledWith('How am I doing?', expect.any(Array));
    expect(
      await screen.findByText('You have two graded assignments.')
    ).toBeInTheDocument();
  });

  it('shows an error message when the request fails', async () => {
    vi.mocked(api.chat).mockRejectedValue(new Error('network'));
    render(<Chatbot />);
    await userEvent.click(screen.getByLabelText('Open assistant'));
    await userEvent.type(screen.getByLabelText('Message'), 'hi');
    await userEvent.click(screen.getByLabelText('Send message'));
    expect(
      await screen.findByText(/could not reach the assistant/)
    ).toBeInTheDocument();
  });
});

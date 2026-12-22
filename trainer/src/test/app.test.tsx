import { describe, it, expect } from 'vitest';
import { attemptReducer, type AttemptState } from '../attemptRules.js';
import { render, screen, fireEvent } from '@testing-library/react';
import { ConnectScreen } from '../components/ConnectScreen.js';


describe('attemptReducer', () => {
  it('запрещает изменять ответы после завершения попытки', () => {
    const submittedState: AttemptState = {
      status: 'submitted',
      answers: [{ taskId: 'ts-1', kind: 'single-choice', optionId: 'b' }],
      selectedTaskId: 'ts-1',
      viewMode: 'review',
    };

    const action = {
      type: 'SET_ANSWER' as const,
      answer: { taskId: 'ts-1', kind: 'single-choice', optionId: 'c' as const },
    };

    const newState = attemptReducer(submittedState, action);

    expect(newState.answers).toEqual(submittedState.answers);
    expect(newState.answers[0].optionId).toBe('b');
  });
});


describe('ConnectScreen', () => {
  it('вызывает onConnect с введёнными данными при отправке формы', () => {
    const onConnect = vi.fn();

    render(<ConnectScreen onConnect={onConnect} error={null} isLoading={false} />);

    
    const baseUrlInput = screen.getByPlaceholderText('http://localhost:3001');
    const accessCodeInput = screen.getByPlaceholderText('DEMO-A6');
    const submitButton = screen.getByText('Подключиться');

    
    fireEvent.change(baseUrlInput, { target: { value: 'http://test:3001' } });
    fireEvent.change(accessCodeInput, { target: { value: 'TEST-CODE' } });

    
    fireEvent.click(submitButton);


    expect(onConnect).toHaveBeenCalledWith('http://test:3001', 'TEST-CODE');
  });
});


describe('trainerApi', () => {
  it('передаёт X-Access-Code в заголовке запроса getAvailableSets', async () => {
    const { trainerApi } = await import('../api/trainerApi.js');


    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve([{ id: 'test', title: 'Test', taskCount: 5 }]),
    });
    global.fetch = mockFetch;

    const config = { baseUrl: 'http://test:3001', accessCode: 'MY-CODE' };

    await trainerApi.getAvailableSets(config);

    
    expect(mockFetch).toHaveBeenCalledWith(
      'http://test:3001/api/available-sets',
      expect.objectContaining({
        headers: expect.objectContaining({
          'X-Access-Code': 'MY-CODE',
        }),
      })
    );
  });
});
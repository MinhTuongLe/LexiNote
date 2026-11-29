import { render, screen } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import OverviewPage from './OverviewPage';
import { Provider } from 'react-redux';
import { store } from '@/store';
import { ToastProvider } from '@/components/ui/Toast';

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AreaChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Area: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  CartesianGrid: () => <div />,
  Tooltip: () => <div />,
  defs: () => <div />,
  linearGradient: () => <div />,
  stop: () => <div />,
}));

vi.mock('./useOverview', () => ({
  useOverview: vi.fn(() => ({
    kpis: [
      { label: 'Total Users', value: '1,000', change: '+12.5%', href: '/dashboard/users', icon: () => null, bg: '#fff', theme: '#000' },
      { label: 'Word Count', value: '5,000', change: '+5.2%', href: '/dashboard/words', icon: () => null, bg: '#fff', theme: '#000' },
    ],
    srsStats: undefined,
    chartData: [],
    timeRange: '7d',
    setTimeRange: vi.fn(),
    startDate: '',
    setStartDate: vi.fn(),
    endDate: '',
    setEndDate: vi.fn(),
    refetchSummary: vi.fn().mockReturnValue({ unwrap: vi.fn().mockResolvedValue({}) }),
    isLoading: false,
    error: null,
  })),
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <Provider store={store}>
    <MemoryRouter>
      <ToastProvider>{children}</ToastProvider>
    </MemoryRouter>
  </Provider>
);

describe('OverviewPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders correctly and shows heading', () => {
    render(<OverviewPage />, { wrapper });
    expect(screen.getByText('System Overview')).toBeInTheDocument();
  });

  it('displays loading state or initial stats', () => {
    render(<OverviewPage />, { wrapper });
    expect(screen.getByText('1,000')).toBeInTheDocument();
    expect(screen.getByText('5,000')).toBeInTheDocument();
  });
});

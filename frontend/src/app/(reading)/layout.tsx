import { ErrorBoundary } from '@/features/shared/components/ErrorBoundary';

/**
 * Reading routes render their own document shell (top bar, container, footer),
 * so this layout adds no padding and no second footer around them.
 */
export default function ReadingLayout({ children }: { children: React.ReactNode }) {
    return <ErrorBoundary>{children}</ErrorBoundary>;
}

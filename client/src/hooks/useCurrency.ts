import { useQuery } from '@tanstack/react-query';
import { getSettings } from '../api';

export const useCurrency = () => {
    const { data: settings } = useQuery({
        queryKey: ['settings'],
        queryFn: getSettings,
        staleTime: 1000 * 60 * 5 // Cache for 5 minutes
    });

    const currencyCode = settings?.currency || 'EUR';

    const formatPrice = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currencyCode,
            minimumFractionDigits: 2
        }).format(amount);
    };

    return {
        currency: currencyCode,
        formatPrice
    };
};

const absoluteDateFormatter = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
});

const absoluteDateTimeFormatter = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
});

export const formatHumanDate = (value: string | null | undefined): string => {
    if (!value) {
        return 'Recently';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Recently';
    }

    return absoluteDateFormatter.format(date);
};

export const formatHumanDateTime = (value: string | null | undefined): string => {
    if (!value) {
        return 'Recently';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Recently';
    }

    return absoluteDateTimeFormatter.format(date);
};

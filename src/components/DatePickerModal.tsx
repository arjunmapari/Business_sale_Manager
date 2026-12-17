import React, { useEffect, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Button, Dialog, IconButton, Portal, Text } from 'react-native-paper';
import { Colors } from '../theme/theme';
import {
  getDaysInMonth,
  getMonthName,
  getTodayISO,
  getYesterdayISO,
  pad2,
  parseISODate,
} from '../utils/formatters';

interface DatePickerModalProps {
  visible: boolean;
  value: string; // YYYY-MM-DD
  title?: string;
  onDismiss: () => void;
  onSelect: (isoDate: string) => void;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function DatePickerModal({
  visible,
  value,
  title = 'Select Date',
  onDismiss,
  onSelect,
}: DatePickerModalProps) {
  const initial = parseISODate(value || getTodayISO());
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const [selectedDate, setSelectedDate] = useState(value || getTodayISO());

  useEffect(() => {
    if (visible) {
      const parsed = parseISODate(value || getTodayISO());
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
      setSelectedDate(value || getTodayISO());
    }
  }, [visible, value]);

  const firstWeekday = new Date(viewYear, viewMonth - 1, 1).getDay();
  const daysInMonth = getDaysInMonth(viewYear, viewMonth);

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(d);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear(y => y - 1);
    } else {
      setViewMonth(m => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear(y => y + 1);
    } else {
      setViewMonth(m => m + 1);
    }
  };

  const selectQuick = (iso: string) => {
    const parsed = parseISODate(iso);
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
    setSelectedDate(iso);
  };

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title style={styles.title}>{title}</Dialog.Title>
        <Dialog.Content>
          <View style={styles.quickRow}>
            <TouchableOpacity
              style={styles.quickChip}
              onPress={() => selectQuick(getTodayISO())}>
              <Text style={styles.quickChipText}>Today</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickChip}
              onPress={() => selectQuick(getYesterdayISO())}>
              <Text style={styles.quickChipText}>Yesterday</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.monthHeader}>
            <IconButton icon="chevron-left" size={22} onPress={goPrevMonth} />
            <Text variant="titleMedium" style={styles.monthLabel}>
              {getMonthName(viewMonth)} {viewYear}
            </Text>
            <IconButton icon="chevron-right" size={22} onPress={goNextMonth} />
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map(wd => (
              <Text key={wd} style={styles.weekText}>
                {wd}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((day, index) => {
              if (day === null) {
                return <View key={`empty-${index}`} style={styles.dayCell} />;
              }
              const cellISO = `${viewYear}-${pad2(viewMonth)}-${pad2(day)}`;
              const isSelected = cellISO === selectedDate;
              const isToday = cellISO === getTodayISO();

              return (
                <TouchableOpacity
                  key={cellISO}
                  style={[
                    styles.dayCell,
                    isToday && !isSelected && styles.todayCell,
                    isSelected && styles.selectedCell,
                  ]}
                  onPress={() => setSelectedDate(cellISO)}>
                  <Text
                    style={[
                      styles.dayText,
                      isToday && !isSelected && styles.todayText,
                      isSelected && styles.selectedText,
                    ]}>
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Cancel</Button>
          <Button
            mode="contained"
            onPress={() => {
              onSelect(selectedDate);
              onDismiss();
            }}>
            Confirm
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: {
    borderRadius: 18,
    backgroundColor: Colors.surface,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  quickChip: {
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  quickChipText: {
    color: Colors.primaryDark,
    fontWeight: '600',
    fontSize: 12,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  monthLabel: {
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekText: {
    width: '14.285%',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.285%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  todayCell: {
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  selectedCell: {
    backgroundColor: Colors.primary,
  },
  dayText: {
    fontSize: 13,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  todayText: {
    color: Colors.primary,
    fontWeight: '700',
  },
  selectedText: {
    color: Colors.white,
    fontWeight: '700',
  },
});

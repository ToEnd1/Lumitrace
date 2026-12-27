package com.moe.countdown;

import java.text.ParsePosition;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/** 小组件离线重算日历日，避免跨天后仍显示上次同步的旧数字。 */
final class WidgetDays {

    static final class Value {
        final int days;
        final String label;
        final String sub;

        Value(int days, String label, String sub) {
            this.days = days;
            this.label = label;
            this.sub = sub;
        }
    }

    private WidgetDays() { }

    static Value resolve(String base, String storedTarget, String type, String repeat,
                         int everyN, String[] lunarTargets, Calendar reference) {
        Calendar now = day(reference);
        Calendar origin = parse(base);
        Calendar stored = parse(storedTarget);
        Calendar target = null;
        boolean up = "up".equals(type);
        String rule = repeat == null ? "none" : repeat;

        if (up) {
            target = origin != null ? origin : stored;
        } else if ("every_n".equals(rule) && origin != null) {
            int n = everyN > 0 ? everyN : 1;
            long diff = daysBetween(origin, now);
            target = day(origin);
            if (diff > 0) target.add(Calendar.DAY_OF_MONTH, (int) (((diff + n - 1) / n) * n));
        } else if ("week".equals(rule) && origin != null) {
            target = day(now);
            int delta = (origin.get(Calendar.DAY_OF_WEEK) - now.get(Calendar.DAY_OF_WEEK) + 7) % 7;
            target.add(Calendar.DAY_OF_MONTH, delta);
        } else if ("month".equals(rule) && origin != null) {
            target = monthly(now, origin.get(Calendar.DAY_OF_MONTH));
            if (target.before(now)) {
                Calendar next = day(now);
                next.add(Calendar.MONTH, 1);
                target = monthly(next, origin.get(Calendar.DAY_OF_MONTH));
            }
        } else if ("year".equals(rule) && origin != null) {
            target = yearly(now, origin.get(Calendar.MONTH), origin.get(Calendar.DAY_OF_MONTH));
            if (target.before(now)) {
                Calendar next = day(now);
                next.add(Calendar.YEAR, 1);
                target = yearly(next, origin.get(Calendar.MONTH), origin.get(Calendar.DAY_OF_MONTH));
            }
        } else if ("lunar_year".equals(rule) && lunarTargets != null) {
            for (String iso : lunarTargets) {
                Calendar candidate = parse(iso);
                if (candidate != null && !candidate.before(now)
                        && (target == null || candidate.before(target))) {
                    target = candidate;
                }
            }
            if (target == null) target = stored;
        } else {
            target = stored != null ? stored : origin;
        }

        if (target == null) return null;
        int days;
        String label;
        if (up) {
            int since = (int) daysBetween(target, now);
            days = Math.abs(since);
            label = since == 0 ? "今天" : (since > 0 ? "已经" : "还有");
        } else {
            int diff = (int) daysBetween(now, target);
            days = Math.abs(diff);
            label = diff == 0 ? "今天" : (diff < 0 ? "已经" : "还有");
        }
        return new Value(days, label, formatSub(target));
    }

    private static Calendar monthly(Calendar ref, int day) {
        Calendar out = day(ref);
        out.set(Calendar.DAY_OF_MONTH, 1);
        out.set(Calendar.DAY_OF_MONTH, Math.min(day, out.getActualMaximum(Calendar.DAY_OF_MONTH)));
        return out;
    }

    private static Calendar yearly(Calendar ref, int month, int day) {
        Calendar out = day(ref);
        out.set(Calendar.MONTH, month);
        out.set(Calendar.DAY_OF_MONTH, 1);
        out.set(Calendar.DAY_OF_MONTH, Math.min(day, out.getActualMaximum(Calendar.DAY_OF_MONTH)));
        return out;
    }

    private static Calendar parse(String iso) {
        if (iso == null || iso.length() != 10) return null;
        try {
            SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd", Locale.CHINA);
            fmt.setLenient(false);
            ParsePosition pos = new ParsePosition(0);
            Date date = fmt.parse(iso, pos);
            if (date == null || pos.getIndex() != iso.length()) return null;
            Calendar out = Calendar.getInstance();
            out.setTime(date);
            return day(out);
        } catch (Exception ignored) {
            return null;
        }
    }

    private static Calendar day(Calendar value) {
        Calendar out = (Calendar) value.clone();
        out.set(Calendar.HOUR_OF_DAY, 0);
        out.set(Calendar.MINUTE, 0);
        out.set(Calendar.SECOND, 0);
        out.set(Calendar.MILLISECOND, 0);
        return out;
    }

    private static long daysBetween(Calendar from, Calendar to) {
        return Math.round((day(to).getTimeInMillis() - day(from).getTimeInMillis()) / 86400000.0);
    }

    private static String formatSub(Calendar date) {
        String weekdays = "日一二三四五六";
        return date.get(Calendar.YEAR) + "年" + (date.get(Calendar.MONTH) + 1) + "月"
                + date.get(Calendar.DAY_OF_MONTH) + "日 周"
                + weekdays.charAt(date.get(Calendar.DAY_OF_WEEK) - 1);
    }
}

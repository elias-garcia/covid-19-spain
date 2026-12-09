import React from "react";
import { ResponsiveLine, Serie, LineSvgProps, Line } from "@nivo/line";
import WidgetCard from "../../../../shared/widget-card/widget-card.view";
import useStyles from "./line-chart.styles";
import useNivoTheme from "../../../../../styles/nivo-theme";
import { useTheme, useMediaQuery } from "@material-ui/core";

const MILLISECONDS_IN_A_DAY = 24 * 60 * 60 * 1000;
const MAX_DAYS_WITH_DAILY_TICKS = 120;
const MAX_POINTS_WITH_DOTS = 80;
const TICKS_COUNT = 24;

export type LineChartDataItem = Serie;

export type LineChartData = LineChartDataItem[];

export interface LineChartProps {
  readonly data: LineChartData | undefined;
  readonly title: string;
}

const LineChart: React.FC<LineChartProps> = ({ data, title }) => {
  const classes = useStyles();
  const theme = useTheme();
  const nivoTheme = useNivoTheme(theme);
  const matchesUpLg = useMediaQuery(theme.breakpoints.up("lg"));

  if (!data) {
    return <></>;
  }

  const dates: number[] = data
    .reduce<number[]>(
      (acc, serie) => [
        ...acc,
        ...serie.data.map(({ x }) => new Date(String(x)).getTime()),
      ],
      []
    )
    .sort((a, b) => a - b);
  const days = (dates[dates.length - 1] - dates[0]) / MILLISECONDS_IN_A_DAY;
  const pointsCount = Math.max(...data.map((serie) => serie.data.length), 0);
  // Over a few months, the days don't fit on the axis: it shows the months.
  const formatTick = (value: string | number | Date): string =>
    days > MAX_DAYS_WITH_DAILY_TICKS
      ? new Date(value).toLocaleDateString(undefined, {
          month: "short",
          year: "numeric",
        })
      : new Date(value).toLocaleDateString();

  const responsiveLineChartProps: LineSvgProps = {
    theme: nivoTheme,
    data,
    margin: { top: 45, right: 10, bottom: 85, left: 40 },
    // Reports aren't daily: the time scale keeps the gaps between them.
    xScale: {
      type: "time",
      format: "%Y-%m-%d",
      precision: "day",
    },
    yScale: {
      type: "linear",
      min: "auto",
      max: "auto",
    },
    xFormat: (value) => new Date(value).toLocaleDateString(),
    yFormat: (value) => Number(value).toLocaleString(),
    curve: "monotoneX",
    enablePoints: pointsCount <= MAX_POINTS_WITH_DOTS,
    axisBottom: {
      orient: "bottom",
      format: formatTick,
      tickValues: TICKS_COUNT,
      tickSize: 5,
      tickPadding: 5,
      tickRotation: -60,
      legendOffset: 50,
      legendPosition: "middle",
    },
    axisLeft: {
      orient: "left",
      format: ".2s",
      tickSize: 5,
      tickPadding: 5,
      tickRotation: 0,
      legendOffset: -50,
      legendPosition: "middle",
    },
    colors: { scheme: "nivo" },
    useMesh: true,
    enableSlices: "x",
    legends: [
      {
        anchor: "top",
        direction: "row",
        translateY: -40,
        itemsSpacing: 8,
        itemDirection: "left-to-right",
        itemWidth: 140,
        itemHeight: 20,
        symbolSize: 16,
        itemTextColor: theme.palette.text.primary,
      },
    ],
  };

  return (
    <WidgetCard title={title}>
      <div className={classes.root}>
        {matchesUpLg ? (
          <ResponsiveLine {...responsiveLineChartProps} />
        ) : (
          <Line {...responsiveLineChartProps} width={1200} height={300} />
        )}
      </div>
    </WidgetCard>
  );
};

export default LineChart;

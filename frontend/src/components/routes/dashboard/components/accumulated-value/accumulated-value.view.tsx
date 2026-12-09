import React from "react";
import { Typography } from "@material-ui/core";
import { SvgIconComponent } from "@material-ui/icons";

import useStyles from "./accumulated-value.styles";
import WidgetCard from "../../../../shared/widget-card/widget-card.view";
import AccumulatedValueDiff from "../accumulated-value-diff/accumulated-value-diff.view";

export interface AccumulatedValueProps {
  readonly label: string;
  readonly icon: SvgIconComponent;
  readonly color: string;
  readonly total: number;
  readonly diff: number;
  readonly invertDiffColor?: boolean;
  // Set when the figure is older than the last report.
  readonly until?: string | null;
}

const AccumulatedValue: React.FC<AccumulatedValueProps> = ({
  label,
  icon: Icon,
  color,
  total,
  diff,
  invertDiffColor,
  until,
}) => {
  const classes = useStyles({ color });

  return (
    <WidgetCard className={classes.cardContent}>
      <div className={classes.iconWrapper}>
        <Icon className={classes.icon} />
      </div>
      <Typography className={classes.total} variant="h4">
        {total.toLocaleString()}
      </Typography>
      <Typography>{label}</Typography>
      {/* Always there, so the cards line up whether they have a date or not. */}
      <Typography variant="caption" color="textSecondary">
        {until ? `Until ${new Date(until).toLocaleDateString()}` : "\u00a0"}
      </Typography>
      <AccumulatedValueDiff
        value={diff}
        invertColor={invertDiffColor ? true : false}
      />
    </WidgetCard>
  );
};

export default AccumulatedValue;

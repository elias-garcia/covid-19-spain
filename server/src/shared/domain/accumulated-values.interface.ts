import { Field } from "./report.interface";

export { AccumulatedValues };

type AccumulatedValues = {
  [key in Field]: {
    readonly total: number;
    readonly diffWithYesterday: number;
    // The date of the last report with this figure: the ministry stopped
    // publishing some of them.
    readonly timestamp: Date | null;
  };
};

import { Field } from "./report.interface";

type AccumulatedValues = {
  [key in Field]: {
    readonly total: number;
    readonly diffWithYesterday: number;
    // The date of the last report with this figure.
    readonly timestamp: string | null;
  };
};

export default AccumulatedValues;

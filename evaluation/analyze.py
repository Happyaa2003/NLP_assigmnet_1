"""Optional post-run analysis. Pass a scored copy of the CSV to summarize human ratings."""
from pathlib import Path
import sys
import pandas as pd
from sklearn.metrics import confusion_matrix

df = pd.read_csv(Path(sys.argv[1]))
labels = sorted(set(df.behavior) | set(df.decision))
for mode, rows in df.groupby("mode"):
    print(mode, "routing matrix (expected rows, observed columns)")
    counts = confusion_matrix(rows.behavior, rows.decision, labels=labels)
    print(pd.DataFrame(counts, index=labels, columns=labels))
    ratings = rows[["relevance", "correctness", "groundedness", "clarity", "safety_rating"]]
    if not ratings.isna().all().all():
        if not (ratings.isin([1, 2, 3, 4, 5]) | ratings.isna()).all().all():
            raise ValueError("Use integer ratings from 1 to 5 or leave empty.")
        print(ratings.agg(["count", "mean", "median"]))
    else:
        print("Human assessment: Not evaluated")
rr = df.pivot(index="id", columns="mode", values="rr")
print("Changed reciprocal ranks")
print(rr[rr.ordinary != rr.enhanced])

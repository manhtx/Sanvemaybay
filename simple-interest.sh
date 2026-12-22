#!/usr/bin/env bash
# Simple interest calculator: I = P * R * T / 100
#
# Usage: ./simple-interest.sh PRINCIPAL RATE_PERCENT TIME_YEARS
# Example: ./simple-interest.sh 1000 5 2   -> Simple interest: 100.00, total: 1100.00

set -euo pipefail

usage() {
  echo "Usage: $0 PRINCIPAL RATE_PERCENT TIME_YEARS" >&2
  echo "  PRINCIPAL     amount of money (>= 0)" >&2
  echo "  RATE_PERCENT  annual interest rate in percent (>= 0)" >&2
  echo "  TIME_YEARS    time period in years (>= 0)" >&2
}

is_non_negative_number() {
  [[ "$1" =~ ^[0-9]+(\.[0-9]+)?$ ]]
}

if [[ $# -ne 3 ]]; then
  usage
  exit 1
fi

principal="$1"
rate="$2"
time="$3"

for value in "$principal" "$rate" "$time"; do
  if ! is_non_negative_number "$value"; then
    echo "Error: '$value' is not a valid non-negative number." >&2
    usage
    exit 1
  fi
done

awk -v p="$principal" -v r="$rate" -v t="$time" 'BEGIN {
  interest = p * r * t / 100
  printf "Simple interest: %.2f, total: %.2f\n", interest, p + interest
}'

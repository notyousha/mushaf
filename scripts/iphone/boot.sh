# Starts the simulator $1. One that hangs is put down and started again: it once sat 44 minutes, until the job's own end.
for n in 1 2 3; do
  xcrun simctl boot "$1" 2>/dev/null
  perl -e 'alarm shift; exec @ARGV' 300 xcrun simctl bootstatus "$1" -b && exit 0
  echo "SAID simulator hung, try $n"
  killall -9 com.apple.CoreSimulator.CoreSimulatorService 2>/dev/null
  xcrun simctl shutdown "$1" 2>/dev/null
done
exit 1

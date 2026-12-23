#!/bin/bash
# usage: sheet.sh out.jpg cols crop(WxH+X+Y|none) img...
out=$1; cols=$2; crop=$3; shift 3
T=$(mktemp -d /tmp/claude-0/s/395987841854/scratchpad/m/t.XXXX)
i=0; for f in "$@"; do i=$((i+1)); if [ "$crop" = none ]; then cp "$f" $T/$(printf %02d $i).jpg; else convert "$f" -crop $crop +repage $T/$(printf %02d $i).jpg; fi; done
montage $T/*.jpg -tile ${cols}x -geometry +4+4 "$out"; rm -rf $T

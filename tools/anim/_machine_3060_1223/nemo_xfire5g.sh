sed -n '1,/^g()/p' nemo_xfire5.sh | grep -v '^run U' > _g.sh; echo 'g UL 12431; g UR 12432' >> _g.sh; bash _g.sh

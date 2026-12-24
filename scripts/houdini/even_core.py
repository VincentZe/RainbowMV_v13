import under_ring as base
from ring_source import apply_ring
from under_ring import hou,NET,OUT,HIP
hou.hipFile.load(str(HIP),suppress_save_prompt=True)
n=hou.node(NET)
apply_ring(n)
base.CACHE=OUT/'vdb/even_core'
import sys
if '--sequence' in sys.argv:base.CACHE=OUT/'vdb/master_core'
base.simulate(4247 if '--sequence' in sys.argv else 4138)

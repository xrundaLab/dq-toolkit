export const placements=[
 {id:2,name:'商业街大屏',price:5,hours:24,route:'#live/screen',description:'在中央广场展示，点击屏幕可打开推广目标。'},
 {id:3,name:'银河商报',price:10,hours:24,route:'#live/news',description:'登上商报头版，独立的付费主广告版面。'},
 {id:0,name:'集市广告屏',price:5,hours:24,route:'#live/market',description:'在项目集市顶部轮播。'},
 {id:1,name:'广场旺铺',price:15,hours:48,orderable:false,route:'#live/market',description:'暂停新购。已购订单按原档期在集市顶部固定展示。'}
]
export const placement=id=>placements.find(p=>p.id===id)
export const orderState=(o,now)=>o.start>now?'queued':o.end>now?'active':'expired'

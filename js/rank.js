/* ---------- exercises ranked by what studies measured ----------
   Every study below was checked against its PubMed abstract. The papers do not give these scores: the app adds up three parts.
   k = how well it works this muscle (half), t = room for more weight and a steady position (30%), l = load while the muscle is long (20%).
   l counts least because trained people grew the same with stretched partials and full reps (Wolf 2025). */
const STUDY = { // id: [short name, what was found, PubMed id]
  legpress: ['Kinoshita 2026', '12 tuần, 17 người. Đạp chân: mông +15,4%, cơ khép lớn +6,2%, đùi trước +4,9%. Đá đùi: đùi trước +7,1%, riêng cơ thẳng đùi +13,2%', 41630124],
  overhead: ['Maeo 2023', '12 tuần, 21 người. Duỗi tay qua đầu: tay sau +19,9%. Duỗi tay bên thân: +13,9%', 35819335],
  seatcurl: ['Maeo 2021', '12 tuần, 20 người. Cuốn chân ngồi: đùi sau +14%. Cuốn chân nằm: +9%', 33009197],
  nordic: ['Maeo 2024', '34 buổi, 42 người. Cuốn chân khi gập hông sâu: đùi sau +18%. Nordic: +11%', 38857522],
  calf: ['Kinoshita 2023', '12 tuần, 14 người. Nhón đứng: bắp chân +5,6%. Nhón ngồi: +2,1%, hai đầu cơ sinh đôi gần như không to', 38156065],
  calfpart: ['Kassiano 2023', '8 tuần, 42 người, nhón trên máy đạp chân. Nửa dưới của động tác: +15,2%. Cả hành trình: +6,7% (đầu trong bắp chân)', 37015016],
  thrust: ['Plotkin 2023', '9 tuần, 34 người. Đẩy hông và squat làm mông to ngang nhau, squat làm đùi to hơn. Hai tác giả có bán đồ tập', 37877099],
  depth: ['Kubo 2019', '10 tuần, 17 người. Squat sâu: mông +6,7%, cơ khép +6,2%. Nửa squat: +2,2% và +2,7%. Đùi sau không to', 31230110],
  smith: ['Zabaleta-Korta 2021', 'Squat máy Smith làm to cơ rộng ngoài, đá đùi làm to cơ thẳng đùi', 34743671],
  sqext: ['Kassiano 2026', '8 tuần, 63 người. Đá đùi làm to cơ thẳng đùi hơn (+11% đến +18%, squat máy Smith +2% đến +8%). Squat làm to phần dưới cơ rộng ngoài hơn', 41379528],
  lean: ['Larsen 2025', '10 tuần, 22 người. Đá đùi ngả lưng ra sau: cơ thẳng đùi to hơn ngồi thẳng', 39699974],
  glute: ['Neto 2020', 'Tổng hợp 16 nghiên cứu điện cơ mông: bước lên bục, deadlift, đẩy hông, chùng chân đều trên 60% mức tối đa', 32132843],
  incline: ['Chaves 2020', '8 tuần, 47 người. Đẩy dốc lên: ngực phần trên dày hơn đẩy ngang 0,62 cm', 32922646],
  angle: ['Rodríguez-Ridao 2020', 'Điện cơ, 30 người. Ghế dốc 30° dùng ngực trên nhiều nhất, trên 45° thì vai gánh', 33049982],
  order: ['Brandão 2020', '43 người. Đẩy ngực làm to ngực và đầu ngoài tay sau, nằm duỗi tay làm to đầu dài tay sau', 32149887],
  fly: ['Solstad 2020', 'Điện cơ, 17 người. Đẩy ngực dùng ngực nhiều hơn ép ngực tạ đơn', 33239937],
  db: ['Farias 2017', 'Điện cơ. Đẩy tạ đơn dùng ngực nhiều hơn thanh đòn', 27669189],
  free: ['Haugen 2023', 'Tổng hợp 13 nghiên cứu, 1.016 người. Máy và tạ tự do làm cơ to ngang nhau', 37582807],
  lateral: ['Larsen 2025', '8 tuần, 24 người đã tập lâu. Dang tay tạ đơn và dang tay cáp làm to vai giữa ngang nhau', 40692697],
  delts: ['Campos 2020', 'Điện cơ, 13 người. Vai trước: đẩy vai 33%, đẩy ngực 21%. Vai giữa: dang tay 30%, đẩy vai 28%, đẩy ngực 5%', 33312291],
  rear: ['Franke 2015', 'Điện cơ, 12 người. Ép ngược trên máy dùng vai sau nhiều hơn kéo cáp ngồi và kéo xô', 24947920],
  curls: ['Kassiano 2025', '63 người. Cuốn tay ghế dốc làm to phần trên bắp tay, cuốn tay tựa đệm làm to phần dưới', 39809454],
  preach: ['Zabaleta-Korta 2023', '9 tuần, 38 người. Cuốn tay tựa đệm làm to phần dưới bắp tay, cuốn tay ghế dốc không thấy to', 37559762],
  curls2: ['Kobayashi 2026', '12 tuần, 21 người, đo bằng cộng hưởng từ. Ghế dốc: bắp tay +22,1%, cơ cánh tay +17,1%. Tựa đệm: +18,9% và +21,1%. Cộng cả tay trước thì ngang nhau', 42829982],
  rows: ['Lehman 2004', 'Điện cơ. Kéo cáp ngồi dùng lưng giữa nhiều nhất, xô cũng nhỉnh hơn kéo xô tay rộng', 15228624],
  met: ['Compendium 2024', 'Bảng năng lượng của 1.114 hoạt động, gộp từ 701 bài báo. Cho biết mỗi bài đốt gấp mấy lần lúc ngồi yên', 38242596],
  hiit: ['Wewege 2017', 'Tổng hợp 13 nghiên cứu ở người thừa cân. HIIT và cardio đều giảm mỡ như nhau, HIIT tốn ít hơn khoảng 40% thời gian', 28401638],
  mix: ['Wilson 2012', 'Tổng hợp nhiều nghiên cứu. Tập tạ kèm chạy làm cơ to ít hơn, kèm đạp xe thì không', 22002517],
  mix2: ['Schumann 2022', 'Tổng hợp mới hơn. Tập thêm cardio không làm cơ to ít đi, chạy hay đạp xe đều vậy', 34757594],
  grip: ['Lusk 2010', 'Điện cơ. Kéo xô úp tay dùng xô nhiều hơn ngửa tay, rộng hay hẹp như nhau', 20543740],
  width: ['Andersen 2014', 'Điện cơ. Kéo xô tay hẹp, vừa hay rộng gần như nhau', 24662157],
  latrev: ['Di Fonza 2026', 'Tổng quan điện cơ. Kéo xô trước ngực là lựa chọn tốt cho xô, pullover lại vào ngực nhiều hơn. Kéo người nằm ngang dùng xô mạnh nhất trong các bài chèo, nhưng chỉ đo 7 người', 42647355],
  part: ['Wolf 2025', 'Người đã tập lâu. Nửa hành trình lúc cơ dài và cả hành trình làm cơ to như nhau', 39959841],
  absx: ['Escamilla 2006', 'Điện cơ, 21 người. Lăn bánh xe, treo người co gối và gập bụng ngược trên ghế dốc dùng bụng nhiều nhất', 16649890],
  shrug: ['Ekstrom 2003', 'Điện cơ, 30 người. Nhún vai dùng cầu vai trên nhiều nhất trong 10 bài', 12774999],
  push: ['Kikuchi 2017', '8 tuần. Chống đẩy và đẩy ngực nhẹ làm ngực và tay sau to ngang nhau', 29541130],
  press: ['Coratella 2020', 'Điện cơ, người tập thể hình. Đẩy máy và đẩy dốc xuống dùng ngực ngang đẩy ngang. Đẩy máy dùng ngực trên ít nhất', 31397215],
  smithb: ['Schick 2010', 'Điện cơ. Đẩy ngực máy Smith và thanh đòn tự do chỉ khác nhau ở vai giữa', 20093960],
  incdb: ['Luczak 2013', 'Điện cơ, 24 nữ, tạ đơn. Lúc hạ tạ thì ghế dốc dùng ngực trên nhiều hơn ghế phẳng, lúc đẩy lên thì ngược lại', 26464884],
  dip: ['McKenzie 2022', 'Điện cơ, 13 người. Xà kép dùng tay sau mạnh hơn chống tay lên ghế, mà vai ít phải ngửa ra sau hơn', 36293792],
  bgrip: ['Saeterbakken 2021', 'Điện cơ, 28 người. Đẩy ngực nắm hẹp hoặc vừa dùng tay sau nhiều hơn nắm rộng', 34198674],
  pull: ['Youdas 2010', 'Điện cơ. Kéo xà úp tay và ngửa tay dùng xô mạnh như nhau. Ngửa tay thêm tay trước, úp tay thêm cầu vai dưới', 21068680],
  row3: ['Fenwick 2009', 'Điện cơ, 7 người. Kéo người nằm ngang dùng xô và lưng trên mạnh nhất, lưng dưới chịu tải ít nhất. Chèo tạ đòn thì lưng dưới chịu tải nhiều nhất', 19620925],
  rowgrip: ['Padovan 2026', 'Điện cơ. Kéo cáp ngồi tay hẹp vào xô nhiều hơn, tay rộng vào cầu vai và lưng giữa nhiều hơn', 43081124],
  pullo: ['Marchetti 2011', 'Điện cơ, 8 người. Pullover dùng ngực nhiều hơn xô', 21975179],
  upright: ['McAllister 2013', 'Điện cơ, 16 người. Kéo tạ dọc thân nắm càng rộng thì vai và cầu vai làm càng nhiều', 22362088],
  raises: ['Coratella 2020b', 'Điện cơ, người tập thể hình. Dang tay dùng vai giữa nhiều hơn hẳn nâng tay ra trước, nâng ra trước dùng vai trước nhiều hơn', 32824894],
  ohp: ['Saeterbakken 2013', 'Điện cơ, 15 người. Vai trước khi đẩy thanh đòn thấp hơn đẩy tạ đơn: ngồi thấp hơn 11%, đứng thấp hơn 15%', 23096062],
  deltrev: ['Rabello 2024', 'Tổng hợp điện cơ. Vai sau hoạt động mạnh nhất khi kéo xà và kéo người nằm ngang, vai giữa khi dang tay, vai trước khi ép hoặc đẩy ghế dốc', 39593452],
  ez: ['Marcolin 2018', 'Điện cơ. Cuốn tay thanh cong dùng bắp tay nhiều hơn tạ đơn, thanh thẳng gần ngang thanh cong', 30013836],
  hand: ['Coratella 2023', 'Điện cơ, 10 người tập thể hình. Ngửa tay dùng bắp tay nhiều hơn cầm búa 12% và úp tay 19%. Cơ cánh tay quay cũng mạnh nhất khi ngửa tay', 36976950],
  curl4: ['Croskery 2026', 'Điện cơ, 15 người. Cuốn tay tì đùi dùng bắp tay mạnh nhất, tạ đơn và ghế dốc bằng nhau, cầm búa thấp nhất', 42874306],
  squatv: ['Coratella 2021', 'Điện cơ, người tập thể hình. Squat trước dùng cơ thẳng đùi nhiều hơn squat sâu thường, và dùng mông nhiều hơn lúc hạ xuống', 33477561],
  box: ['McBride 2010', 'Điện cơ. Squat ngồi hộp nhìn chung dùng cơ ít hơn squat thường một chút', 21132859],
  lunge: ['Amanuma 2025', '9 tuần, chỉ 8 người. Chùng chân tạ tự do và đạp chân dốc làm đùi trước to ngang nhau', 41316621],
  hinge: ['McAllister 2014', 'Điện cơ, 12 người. Trong bốn bài, đùi sau mạnh nhất ở Romanian và glute ham raise, hơn cuốn chân và good morning', 24149748],
  vary: ['Kassiano 2025b', '10 tuần, 70 người. Chỉ đạp chân và deadlift chân thẳng làm đùi to ngang nhóm đổi bài, có thêm cuốn chân', 39388663],
  hex: ['Camara 2016', 'Điện cơ. Deadlift thanh lục giác dùng đùi trước nhiều hơn, thanh thẳng dùng đùi sau và lưng dưới nhiều hơn', 26840440],
  sumo: ['Escamilla 2002', 'Điện cơ. Deadlift sumo dùng đùi trước nhiều hơn deadlift thường', 11932579],
  pullth: ['Dicus 2023', 'Điện cơ. So với Romanian: kéo cáp qua chân dùng đùi sau ít hơn 7–13%, duỗi hông ngược dùng mông nhiều hơn 20% và đùi sau nhiều hơn 18–28%', 37113509],
  swing: ['McGill 2012', 'Đo điện cơ khi vung tạ ấm 16 kg: mông khoảng 80% mức tối đa, lưng dưới khoảng 50%', 21997449],
  swing2: ['Del Monte 2020', 'Điện cơ, 14 người. Vung tạ ấm kiểu gập hông dùng đùi sau nhiều hơn kiểu ngồi xổm', 28930870],
  hipext: ['Attarieh 2026', '10 tuần, 17 người, đo bằng cộng hưởng từ. Duỗi hông với cáp: mông lớn +9%. Dạng hông: mông lớn +5%, mông bên +4%', 42842490],
  rdlglute: ['Delgado 2019', 'Điện cơ, 8 người. Mông khi đẩy hông mạnh hơn squat, còn ngang Romanian', 31356511],
  bridge: ['Kennedy 2024', 'Điện cơ, 10 người. Đẩy hông nằm sàn dùng mông mạnh hơn đẩy hông tựa ghế', 35586943],
  single: ['Distefano 2009', 'Điện cơ. Deadlift một chân dùng mông lớn 59% và mông bên 59% mức tối đa', 19574661],
  rhyper: ['Cuthbert 2021', 'Điện cơ. Duỗi hông ngược dùng lưng dưới, mông và đùi sau nhiều hơn ưỡn lưng', 34027916],
  rhyper2: ['Lawrence 2019', 'Điện cơ, 20 người. Ưỡn lưng lại dùng mông và đùi sau nhiều hơn duỗi hông ngược, trái với Cuthbert', 30946266],
  crunch: ['Escamilla 2006b', 'Điện cơ. Lăn bánh xe và gập bụng thường nằm trong nhóm dùng bụng nhiều nhất', 16494072],
  side: ['Youdas 2014', 'Điện cơ. Chống nghiêng người dùng bụng chéo ngoài 63% mức tối đa, mông bên trên 69%', 25177418],
  recum: ['Wehrle 2021', '18 người. Đạp xe ngả lưng có oxy tối đa và công suất thấp hơn đạp xe thẳng lưng', 34179774],
  sets: ['Pelland 2026', 'Tổng hợp nhiều nghiên cứu. Càng nhiều hiệp mỗi tuần cơ càng to, nhưng lợi thêm giảm dần. Bài phụ nên tính nửa hiệp', 41343037],
  sets10: ['Schoenfeld 2017', 'Tổng hợp 15 nghiên cứu. Mỗi hiệp thêm trong tuần giúp cơ to thêm khoảng 0,37%', 27433992],
  sets20: ['Baz-Valle 2022', 'Tổng hợp 7 nghiên cứu, người trẻ đã tập trên một năm. 12–20 hiệp mỗi tuần cho mỗi cơ là mức nên theo', 35291645],
  fail: ['Robinson 2024', 'Tổng hợp nhiều nghiên cứu. Dừng hiệp càng gần hết sức thì cơ càng to, còn sức mạnh gần như không khác', 38970765],
  failm: ['Refalo 2023', 'Tổng hợp nhiều nghiên cứu. Chưa thấy tập tới kiệt sức hẳn làm cơ to hơn dừng trước đó', 36334240],
  guess: ['Halperin 2022', 'Người tập thường đoán thiếu khoảng 1 rep so với sức thật. Đoán đúng hơn khi gần hết sức và khi hiệp từ 12 rep trở xuống', 34542869],
  load: ['Carvalho 2022', 'Tổng hợp nhiều nghiên cứu, cùng khối lượng tập. Tạ nặng hay nhẹ cơ to như nhau, tạ nặng tăng sức tối đa nhiều hơn', 35015560],
  load2: ['Schoenfeld 2017b', 'Tổng hợp 21 nghiên cứu, hiệp nào cũng tập tới hết sức. Tạ nặng và nhẹ làm cơ to ngang nhau', 28834797],
  calfload: ['Schoenfeld 2020', '8 tuần, 26 người mới tập. Nhón chân 6–10 rep và 20–30 rep làm bắp chân to như nhau, cả cơ dép', 32342648],
  rm: ['Kubo 2021', '10 tuần, đẩy ngực, cùng khối lượng tập. 4, 8 hay 12 rep làm ngực to như nhau. 12 rep tăng sức tối đa ít hơn', 32304514],
  loadnet: ['Lopez 2021', 'Tổng hợp 28 nghiên cứu, 747 người. Tạ nặng, vừa hay nhẹ cơ to như nhau, tạ nặng tăng sức nhiều hơn', 33433148],
  heavy: ['Schoenfeld 2016', '8 tuần, 19 người đã tập. Cùng số hiệp thì 8–12 rep làm đùi to hơn 2–4 rep', 27928218],
  many: ['Cumming 2025', '9 tuần, 14 người đã tập. 3–5 rep và 20–25 rep làm đùi to như nhau khi tập hết sức', 40827709],
  ache: ['Fisher 2017', '7 người, đá đùi tới hết sức. Tạ nhẹ nhiều rep khó chịu hơn và lâu hơn, sức lên như nhau', 28006852],
  eorder: ['Nunes 2021', 'Tổng hợp 11 nghiên cứu. Bài nào tập trước thì bài đó lên sức nhiều hơn, còn cơ to như nhau', 32077380],
  flyfirst: ['Brennecke 2009', '12 người đã tập. Ép ngực trước rồi đẩy ngực thì ngực không hoạt động hơn, tay sau phải gánh nhiều hơn', 19855317],
  prefly: ['Gołaś 2017', '8 người, đẩy ngực rất nặng. Ép ngực dốc trước không làm ngực hoạt động hơn', 27984499],
  preex: ['Hermann 2026', '8 tuần, 48 người đã tập, bài chân. Làm mỏi bằng bài nhỏ trước không hơn, cách thường còn nhỉnh hơn chút về cơ, chưa chắc chắn', 42516618],
  prefull: ['Fisher 2014', '12 tuần, 39 người đã tập. Bài nhỏ trước hay bài lớn trước, sức và vóc dáng đổi như nhau', 25092528],
  last: ['Simão 2005', '18 người. Bài nào xếp cuối buổi cũng làm được ít rep hơn', 15705026],
  varyx: ['Kassiano 2022', 'Tổng hợp 8 nghiên cứu, 241 nam trẻ. Đổi bài có tính toán giúp cơ to đều hơn, đổi liên tục tùy hứng có thể làm kém đi', 35438660],
  window: ['Schoenfeld 2013', 'Tổng hợp 23 nghiên cứu về cơ, 525 người. Tổng đạm trong ngày quyết định, không phải giờ uống', 24299050],
  prepost: ['Schoenfeld 2017c', '10 tuần, 21 người đã tập. Uống đạm ngay trước hay ngay sau buổi tập cho kết quả như nhau', 28070459],
  splitfb: ['Ramos-Campo 2024', 'Tổng hợp 14 nghiên cứu, 392 người. Cùng số hiệp thì tập toàn thân hay chia nhóm cơ đều cho cơ và sức như nhau', 38595233],
  fb5: ['Zaroni 2019', '18 người tập lâu năm, 8 tuần. Mỗi cơ 5 buổi một tuần làm tay trước và đùi ngoài to hơn mỗi cơ 1 buổi, sức như nhau', 31260419],
  freq: ['Schoenfeld 2019', 'Tổng hợp 25 nghiên cứu. Cùng số hiệp mỗi tuần thì chia mấy buổi cơ cũng to như nhau', 30558493],
  spot1: ['Vispute 2011', '6 tuần, 24 người. Tập bụng 5 ngày mỗi tuần mà không đổi cách ăn: mỡ bụng không giảm', 21804427],
  spot2: ['Brobakken 2023', '10 tuần, 16 nam thừa cân. Chạy kèm tập bụng rất nhiều thì mỡ thân mình giảm thêm khoảng 0,7 kg so với chỉ chạy, tổng mỡ giảm như nhau', 38010201],
  stretch: ['Warneke 2024', 'Tổng hợp 83 nghiên cứu, 2.012 người. Giãn tĩnh từ 60 giây trở lên làm giảm sức tối đa rõ, trung bình chung thì giảm ít', 38735533],
  deepsq: ['Hartmann 2013', 'Tổng quan 164 bài. Chưa có cơ sở để nói squat sâu làm hỏng gối, lực ép sau xương bánh chè cao nhất ở khoảng 90 độ', 23821469],
  sore: ['Damas 2018', 'Tổng quan. Tổn thương cơ không phải thứ làm cơ to, tập ít gây tổn thương vẫn to tương đương', 29282529],
  sore2: ['Flann 2011', '8 tuần. Nhóm bị đau cơ lúc đầu và nhóm không đau có cơ to và sức lên như nhau', 21270317],
  slow: ['Amdi 2025', 'Tổng hợp 9 nghiên cứu, 166 người. Hạ tạ chậm hay nhanh chưa thấy khác về cơ to', 40692176],
  tempo: ['Schoenfeld 2015', 'Tổng hợp 8 nghiên cứu. Mỗi rep từ 0,5 đến 8 giây cơ to như nhau, chậm trên 10 giây có vẻ kém hơn', 25601394],
  rest: ['Singer 2024', 'Nghỉ hơn 60 giây giữa hiệp có lợi hơn một chút. Nghỉ hơn 90 giây không thấy khác thêm', 39205815],
};
// kind of proof: 4 energy measured (cardio only, its three parts are calories, easy to keep up, easy on the joints), 3 growth measured, 2 muscle activity measured, 1 no direct study: reasoned from similar exercises
const PROOF = { 4: ['Đo năng lượng', 'Đo lượng calo tốn lúc tập. Hai phần điểm còn lại là suy luận'], 3: ['Đo cơ to lên', 'Có nghiên cứu đo cơ to lên sau nhiều tuần tập'], 2: ['Đo điện cơ', 'Đo cơ hoạt động mạnh cỡ nào lúc tập, chưa đo cơ to lên'], 1: ['Suy luận', 'Chưa thấy nghiên cứu trực tiếp, suy ra từ bài tương tự'] };
// muscle: [name, one line of advice, "exercise|k|l|t|proof|studies|why" ...]
const RANKS = Object.fromEntries(Object.entries({
  chest: ['Ngực', 'Một bài đẩy và một bài ép là đủ. Máy hay tạ tự do đều được.', `
Bench Press|10|7|8|3|incline order press push|Ngực to lên rõ trong nhiều nghiên cứu, dễ tăng tạ từng chút
Dumbbell Bench Press|10|8|7|2|db|Xuống được sâu hơn thanh đòn, nhưng tạ nặng thì khó vào thế
Machine Chest Press|9|7|9|2|press free|Ngực hoạt động ngang đẩy tạ đòn, vững, tập gần kiệt sức vẫn an toàn
Smith Machine Bench Press|8.5|7|9|2|smithb free|Đường đi cố định, dễ tập tới gần hết sức
Pec Deck|8|8|9|1|fly|Chỉ dùng ngực, tay sau không phải mỏi trước
Cable Crossover|8|8|7|1||Căng đều cả hành trình, khó đứng vững khi nặng
Cable Chest Press|8|7|7|1|free|Giống đẩy máy nhưng phải tự giữ thăng bằng
Chest Dip|8|8|6|1||Vào ngực dưới và tay sau, dễ đau vai
Decline Bench Press|9|6|7|2|press|Ngực hoạt động ngang đẩy ngang, vai trước đỡ hơn
Dumbbell Fly|7|9|5|2|fly|Dùng ngực ít hơn đẩy ngực, khó tăng tạ
Push-up|8.5|6|5|3|push|Ngực và tay sau to ngang đẩy ngực nhẹ, sau đó khó thêm nặng
Dumbbell Floor Press|7|4|7|1||Sàn chặn tay lại, mất phần căng ngực
Dumbbell Pullover|4|8|6|2|latrev pullo|Vào ngực được chút ít
Decline Dumbbell Press|8|7|6.5|1|db|Ngực dưới, khó vào thế khi tạ nặng
Neutral-Grip Dumbbell Press|8.5|7|7|1|db|Nhẹ vai hơn, tay sau làm nhiều hơn
Wide Push-up|8|6|4.5|1||Như chống đẩy thường, dễ mỏi vai
Incline Push-up|6.5|6|4|1||Nhẹ nhất trong các kiểu chống đẩy, hợp mới tập`],
  chestUp: ['Ngực trên', 'Để ghế dốc khoảng 30°. Dốc quá 45° thì vai làm thay.', `
Incline Bench Press|10|7|8|3|incline angle press|Ngực trên dày hơn hẳn so với đẩy ngang
Incline Machine Chest Press|9|7|9|1|incline free|Cùng hướng đẩy, vững và dễ tăng tạ hơn
Incline Dumbbell Press|9|8|7|2|incdb incline angle|Xuống sâu, chỉnh được góc ghế, ngực trên làm nhiều nhất lúc hạ tạ
Smith Machine Incline Press|9|7|8.5|1|incline free|Vững, chỉnh được góc ghế
Incline Cable Fly|7.5|8|7|1||Căng đều, hợp làm bài cuối
Low Cable Fly|7.5|7|7|1||Kéo từ dưới lên đúng hướng sợi cơ
Incline Dumbbell Fly|7|9|5|1|fly|Căng nhiều, khó tăng tạ
Bench Press|6|7|8|3|incline|Vẫn có ngực trên nhưng ít hơn đẩy dốc
Decline Push-up|7|6|5|1||Chân cao, hợp tập ở nhà`],
  lats: ['Lưng xô', 'Kéo úp tay, rộng hay hẹp đều được. Kéo tới ngang ngực.', `
Lat Pulldown|9.5|8|10|2|grip latrev rows|Dùng xô mạnh, chỉnh tạ từng nấc
Close-Grip Lat Pulldown|8.5|8|9.5|2|width|Gần như ngang tay rộng
Pull-up|9.5|8|7|2|pull grip|Xô hoạt động rất mạnh, phải đeo tạ khi đã khỏe
Single-Arm Lat Pulldown|8.5|9|8|1||Sửa được lệch hai bên
Seated Cable Row|9|7|9|2|rows rowgrip|Xô ngang hoặc nhỉnh hơn kéo xô. Nắm hẹp thì vào xô nhiều hơn
Underhand Lat Pulldown|8|8|9|2|grip|Ngửa tay dùng xô ít hơn úp tay
Chin-up|9|8|7|2|pull grip|Xô làm mạnh ngang kéo xà úp tay, thêm tay trước
Machine Row|8|6|9|1|rows|Vững, tựa ngực nên lưng dưới khỏi mỏi
T-Bar Row|8|6|8|1||Nặng được, thiên về lưng giữa
Barbell Row|8|6|6.5|2|row3|Lưng dưới thường mỏi trước
Straight-Arm Pulldown|7|7|7|1||Chỉ dùng xô, hợp làm bài cuối
Dumbbell Pullover|4|8|6|2|latrev pullo|Đo ra vào ngực nhiều hơn xô
Reverse Grip Barbell Row|8|6|6.5|1||Khuỷu sát người, thêm tay trước, lưng dưới mỏi
Rope Straight-Arm Pulldown|7|7|7|1||Như kéo tay thẳng, cuối động tác ép được sâu hơn
Dumbbell Row|8|7|8|1||Kéo khuỷu về hông thì vào xô nhiều hơn
Single-Arm Cable Row|7.5|7|8|2|row3|Từng bên, kéo khuỷu về hông
High Row Machine|8|7.5|9|1||Kéo chéo từ trên xuống, vững
Chest-Supported Dumbbell Row|7.5|6|7.5|1||Vào lưng giữa nhiều hơn xô
Bent-Over Dumbbell Row|7.5|6|6.5|1||Lưng dưới mỏi trước
Smith Machine Row|7.5|6|7.5|1||Đường kéo cố định
Iso-Lateral Row|8|7|9|1||Từng tay, vững, dễ tăng tạ
Inverted Row|8|5|5|2|row3 latrev|Xô hoạt động mạnh trong một nghiên cứu rất nhỏ, khó thêm tạ
Renegade Row|5|5|3|1||Mất sức giữ thăng bằng
Scapular Pull-up|3|5|3|1||Chỉ nhích bả vai, hợp khởi động`],
  midBack: ['Lưng giữa', 'Kéo ngang về phía bụng, cuối động tác ép hai bả vai lại.', `
Seated Cable Row|9.5|8|9|2|rows rowgrip|Dùng lưng giữa nhiều nhất trong các bài đã đo. Nắm rộng thì càng vào lưng giữa
Machine Row|9|8|9.5|1|rows free|Tựa ngực, dồn hết sức cho lưng
Chest-Supported Dumbbell Row|9|8|7.5|1|rows|Tựa ngực, không cần máy
High Row Machine|8.5|7|9|1||Vững, vào cả xô
T-Bar Row|9|7|8|1||Kéo được nặng
Dumbbell Row|8.5|8|8|1||Từng bên, xuống sâu
Single-Arm Cable Row|8|8|8|2|row3|Từng bên, căng đều
Barbell Row|9|7|6.5|2|row3|Lưng làm mạnh đều hai bên, nhưng lưng dưới chịu tải nhiều nhất
Inverted Row|9|6|5|2|row3|Lưng trên làm mạnh nhất trong ba bài chèo đã đo, lưng dưới đỡ mỏi, khó thêm tạ
Renegade Row|5|5|3|1||Mất sức giữ thăng bằng
Iso-Lateral Row|9|8|9|1|free|Từng tay, vững, dễ tăng tạ
Bent-Over Dumbbell Row|8.5|7|6.5|1||Như chèo tạ đòn, lưng dưới mỏi trước
Smith Machine Row|8.5|7|7.5|1||Đường kéo cố định, vẫn phải giữ lưng
Reverse Grip Barbell Row|8|7|6.5|1||Ngửa tay nên vào xô và tay trước nhiều hơn`],
  sideDelt: ['Vai giữa', 'Cáp hay tạ đơn cho kết quả như nhau, thích bài nào tập bài đó.', `
Lateral Raise|9.5|7|8.5|3|lateral delts raises deltrev|Vai giữa to ngang dang tay cáp sau 8 tuần
Cable Lateral Raise|9.5|7|8.5|3|lateral|Vai giữa to ngang dang tay tạ đơn sau 8 tuần
Seated Lateral Raise|9|7|8|1|lateral|Ngồi nên khó lấy đà
Machine Shoulder Press|7.5|5|9|1|delts|Vừa vai trước vừa vai giữa
Cable Upright Row|7.5|6|8|1||Dễ cấn vai nếu kéo quá cao
Dumbbell Shoulder Press|7.5|5|7.5|2|delts|Vai giữa hoạt động gần bằng dang tay
Upright Row|7.5|5|7|2|upright|Nắm rộng thì vai giữa làm nhiều hơn. Dễ cấn vai nếu kéo quá cao
Arnold Press|7|5|6.5|1||Khó tăng tạ hơn đẩy vai thường
Dumbbell Upright Row|7.5|5|7|1||Tay tự do hơn thanh đòn, vẫn dễ cấn vai`],
  frontDelt: ['Vai trước', 'Đẩy ngực đã dùng vai trước nhiều. Mỗi tuần một bài đẩy vai thường là đủ.', `
Machine Shoulder Press|9|6|9.5|1|delts free|Vững, dễ tăng tạ
Smith Machine Shoulder Press|9|6|8.5|1|delts free|Vững, chỉnh được ghế
Dumbbell Shoulder Press|9.5|6|7.5|2|delts ohp|Vai trước làm nhiều hơn đẩy vai thanh đòn
Seated Barbell Press|8.5|6|7.5|2|ohp delts|Nặng được, có tựa lưng, vai trước làm ít hơn tạ đơn một chút
Overhead Press|8.5|6|7|2|ohp delts|Phải giữ thân người nên tạ nhẹ hơn
Incline Bench Press|7.5|8|8|2|angle deltrev|Ghế càng dốc vai trước càng làm nhiều
Bench Press|7|8|8|2|delts|Có vai trước nhưng ít hơn đẩy vai
Cable Front Raise|7|7|8|1||Thường không cần thêm
Front Raise|7|6|7|2|raises|Đúng việc của vai trước, nhưng bài đẩy thường đã đủ
Arnold Press|8.5|6|6.5|1|delts|Như đẩy vai tạ đơn, xoay tay nên phải nhẹ hơn
Push Press|7.5|5|6|1||Chân đẩy giúp, hợp tập sức bật hơn là làm to vai`],
  rearDelt: ['Vai sau', 'Mở tay ngang ra, đừng kéo bằng lưng.', `
Reverse Pec Deck|9.5|7|9.5|2|rear|Dùng vai sau nhiều hơn hẳn kéo cáp ngồi và kéo xô
Cable Rear Delt Fly|9|8|8|1|rear|Cùng động tác, căng đều hơn
Rear Delt Fly|8.5|5|7|1|rear|Nhẹ ở lúc cơ dài, dễ lấy đà
Face Pull|7.5|6|8|1||Thêm cầu vai và xoay vai
Pull-up|7.5|6|7|2|deltrev|Vai sau hoạt động mạnh, nhưng xô thường mỏi trước
Inverted Row|8|6|5|2|deltrev|Vai sau hoạt động mạnh, hợp tập ở nhà, khó thêm tạ
Seated Cable Row|6.5|6|9|2|rear|Có vai sau nhưng ít hơn máy ép ngược
Seated Rear Delt Raise|8|5|7|1||Giống bản đứng cúi người
Band Pull-Apart|6|3|4|1||Hợp khởi động
Cable External Rotation|4|6|6|1||Bài cho khớp vai khỏe, không nhằm làm to vai sau`],
  biceps: ['Tay trước', 'Ghế dốc nghiêng về bắp tay, tựa đệm nghiêng về cơ cánh tay nằm dưới. Tập cả hai là đủ.', `
Preacher Curl|9.5|8.5|8|3|curls2 preach curls|Tay trước to lên ở cả ba nghiên cứu
Machine Preacher Curl|9|8|9|1|preach free|Cùng tư thế, dễ tăng tạ
Cable Preacher Curl|9|8|8.5|1|preach|Cùng tư thế, căng đều
Incline Dumbbell Curl|9.5|9|7|3|curls2 curls preach|Bắp tay to hơn tựa đệm một chút khi đo bằng cộng hưởng từ, dù một nghiên cứu khác không thấy to
Cable Curl|8.5|7|9|1||Căng đều, chỉnh từng nấc
Machine Bicep Curl|8.5|7|9|1|free|Vững, khó gian lận
EZ Bar Curl|9|6|8.5|2|ez|Bắp tay làm nhiều hơn tạ đơn, đỡ mỏi cổ tay hơn thanh thẳng
Bicep Curl|8|6|8|2|ez curl4|Tốt, bắp tay làm ít hơn thanh cong một chút
Barbell Curl|8.5|6|8|2|ez hand|Nặng được, dễ đung đưa
Hammer Curl|7.5|6|8|2|hand curl4|Bắp tay làm ít hơn ngửa tay khoảng 12%, nghiêng về cơ cánh tay
Concentration Curl|8.5|5|7|2|curl4|Bắp tay hoạt động mạnh nhất trong bốn bài đã đo, nhưng tạ nhẹ
Chin-up|7.5|6|7|2|pull|Tay trước làm mạnh hơn kéo xà úp tay, tập được cả lưng
Spider Curl|8|4|7|1||Nặng lúc cơ ngắn, nhẹ lúc cơ dài
Drag Curl|7|4|7|1||Hành trình ngắn
Cable Hammer Curl|7.5|6|8.5|1||Thiên về cơ cánh tay, căng đều
Cross-Body Hammer Curl|7.5|6|7.5|1||Thiên về cơ cánh tay, từng bên
Overhead Cable Curl|8|5|7.5|1||Căng đều, bắp tay ở thế ngắn
Zottman Curl|7.5|6|5.5|1||Tạ phải nhẹ theo lượt hạ tay úp`],
  triceps: ['Tay sau', 'Mỗi tuần nên có một bài đưa tay qua đầu.', `
Cable Overhead Tricep Extension|10|10|8.5|3|overhead|Tay sau to hơn kéo cáp xuống khoảng 1,4 lần
Overhead Tricep Extension|9|10|7|1|overhead|Cùng tư thế qua đầu, dùng tạ đơn
Skull Crusher|9|8|7|3|order|Làm to đầu dài, phần đẩy ngực không làm được
Lying Dumbbell Tricep Extension|8.5|8|7|1|order|Giống bản thanh đòn
Machine Tricep Extension|8|6|9|1||Vững, dễ tăng tạ
Tricep Pushdown|8|5|9.5|3|overhead|Vẫn to, nhưng ít hơn bản qua đầu
V-Bar Pushdown|8|5|9.5|1|overhead|Như kéo cáp thường
Rope Pushdown|8|5|9|1|overhead|Như kéo cáp thường, nghiên cứu không đo riêng dây thừng
Tricep Dip Machine|7.5|6|9|1||Nặng được, thêm ngực
Close-Grip Bench Press|7|6|8|2|bgrip order|Tay sau làm nhiều hơn nắm rộng, nhưng đầu dài vẫn thiếu
Dumbbell Kickback|7|2|6|1||Chỉ nặng ở cuối động tác
Diamond Push-up|7|5|4|1||Hợp tập ở nhà
Bench Dip|6|6|4|2|dip|Tay sau làm yếu hơn xà kép mà vai phải ngửa sâu, dễ đau vai
Reverse-Grip Pushdown|7.5|5|7|1||Ngửa tay nên phải nhẹ hơn kéo cáp thường
Single-Arm Cable Pushdown|8|5|8.5|1|overhead|Như kéo cáp thường, sửa lệch hai bên`],
  quads: ['Đùi trước', 'Đạp chân hoặc squat, cộng thêm đá đùi. Đạp và squat làm to cơ thẳng đùi ít hơn hẳn.', `
Leg Press|9.5|8|9.5|3|legpress lunge vary|Đùi to ngang đá đùi, được thêm mông và cơ khép
Hack Squat|9|9|9|1|depth free|Xuống sâu mà lưng vẫn tựa
Smith Machine Squat|9|9|8.5|3|smith sqext|Vững, xuống sâu được
Leg Extension|9|7|9.5|3|legpress sqext lean smith|Làm to rõ cơ thẳng đùi. Ngả lưng ra sau càng tốt
Squat|9.5|9|6.5|3|depth thrust|Đùi to rõ, nhưng mệt toàn thân và cần kỹ thuật
Front Squat|9|9|6|2|squatv depth|Cơ thẳng đùi làm nhiều hơn squat thường, cổ tay dễ mỏi
Bulgarian Split Squat|8.5|8|6.5|1||Từng chân, tạ nhẹ mà nặng chân
Smith Machine Split Squat|8.5|8|7.5|1||Như trên nhưng vững hơn
Walking Lunge|8|7|5.5|1||Khó giữ thăng bằng khi nặng
Lunge|9|7|5.5|3|lunge|Đùi to ngang đạp chân trong một nghiên cứu nhỏ, khó giữ thăng bằng khi nặng
Trap Bar Deadlift|7|5|7|2|hex|Đùi trước làm nhiều hơn deadlift thường, nhưng không xuống sâu
Goblet Squat|7.5|8|5|1||Tay mỏi trước chân, khó tăng tạ
Step-up|7.5|6|5|1||Tốt cho mông hơn
Dumbbell Split Squat|8|7.5|6|1||Chân đứng yên nên vững hơn bước chùng
Reverse Lunge|8|7|6|1||Nhẹ gối hơn bước tới
Dumbbell Squat|8|8|5.5|1|depth|Tay mỏi trước chân khi tạ nặng
Box Squat|8|7|7|2|box|Ngồi hộp nên khó xuống sâu, vào mông nhiều hơn
Bodyweight Squat|6.5|8|3|1||Hợp mới tập hoặc khởi động
Jump Squat|6|5|3.5|1||Tập sức bật, không nhằm làm to đùi
Box Jump|4|3|3|1||Tập sức bật, không nhằm làm to đùi
Sumo Deadlift|7|6|7|2|sumo|Đùi trước làm nhiều hơn deadlift thường
Dumbbell Sumo Squat|7|8|5|1||Khó tăng tạ`],
  hamstrings: ['Đùi sau', 'Một bài cuốn chân và một bài gập hông. Squat không làm to đùi sau.', `
Seated Leg Curl|10|9|9.5|3|seatcurl|To hơn cuốn chân nằm: 14% so với 9%
Romanian Deadlift|9|10|8|2|hinge nordic|Đùi sau làm mạnh nhất nhóm đã đo, lại căng dưới tạ nặng, thêm mông
Stiff-Leg Deadlift|8.5|10|7.5|3|vary nordic|Đùi to ngang nhóm có thêm cuốn chân, lưng dưới mệt hơn Romanian
Leg Curl|8.5|6|9.5|3|seatcurl|Vẫn tốt, dùng khi phòng không có máy ngồi
Dumbbell Stiff-Leg Deadlift|8|10|6.5|1||Nhẹ hơn thanh đòn, dễ tập
Standing Leg Curl|8|5|9|1|seatcurl|Từng chân, cơ ở thế ngắn
Good Morning|7.5|10|5|2|hinge|Đùi sau làm ít hơn Romanian, nặng lưng dưới
Single-Leg RDL|7.5|9|5|1||Khó giữ thăng bằng
Deadlift|7|7|7|2|hex|Mệt toàn thân mà đùi sau không nhiều
Nordic Curl|8|4|5|3|nordic|To 11%, kém bài cuốn chân lúc gập hông sâu
Glute Ham Raise|9|5|5|2|hinge|Đùi sau làm mạnh ngang Romanian, khó tăng tạ
Cable Pull-Through|6.5|8|6|2|pullth|Đùi sau làm ít hơn Romanian, nhẹ, hợp học động tác
Kettlebell Swing|6.5|7|5|2|swing2|Nhanh và nhẹ, hợp tập sức bật và sức bền`],
  glutes: ['Mông', 'Bài gập hông sâu và bài đẩy hông đều tốt. Squat thì phải xuống sâu.', `
Leg Press|9|9|9.5|3|legpress|Mông to 15,4% sau 12 tuần, xuống sâu
Romanian Deadlift|8.5|10|8|2|rdlglute|Mông làm mạnh ngang đẩy hông, lại căng dưới tạ nặng
Squat|9.5|9|6.5|3|depth thrust|Xuống sâu làm mông to gấp ba nửa squat
Smith Machine Split Squat|8.5|9|8|1|glute|Từng chân mà vẫn vững
Hip Thrust|9.5|5|8.5|3|thrust rdlglute|Mông to ngang squat, đùi ít mệt
Bulgarian Split Squat|9|9|6.5|2|glute|Mông hoạt động rất mạnh, cần thăng bằng
Deadlift|8.5|7|7|2|glute|Mông hoạt động rất mạnh, mệt toàn thân
Trap Bar Deadlift|8.5|6|7.5|2|glute|Dễ giữ lưng hơn deadlift
Walking Lunge|8.5|8|5.5|1|glute|Bước dài thì mông nhiều hơn
Step-up|9|7|5|2|glute|Điện cơ cao nhất, nhưng khó tăng tạ
Hip Abduction|7|5|9|3|hipext|Vào phần trên của mông và mông bên, nên coi là bài thêm
Glute Bridge|8.5|3|8|2|bridge|Mông làm mạnh hơn đẩy hông tựa ghế, nhưng hành trình ngắn
Cable Kickback|8|6|7|3|hipext|Mông lớn to 9% sau 10 tuần, nhất là phần dưới
Box Squat|8.5|7|7|1||Ngồi lùi ra sau nên vào mông
Smith Machine Squat|9|9|8.5|1|depth|Xuống sâu, vững
Sumo Deadlift|8.5|7|7|1|glute|Chân rộng, mông và cơ khép
Dumbbell Stiff-Leg Deadlift|8|9.5|6.5|1||Căng mông, nhẹ hơn thanh đòn
Single-Leg RDL|8.5|9|5|2|single|Tốt nhưng khó giữ thăng bằng
Dumbbell Split Squat|8|8|6|2|glute|Từng chân, vững hơn bước chùng
Lunge|8.5|8|5.5|2|glute|Bước dài thì mông nhiều hơn
Reverse Lunge|8.5|8|6|1|glute|Dễ dồn lực vào chân trước, nhẹ gối hơn
Goblet Squat|7|8.5|5|1|depth|Tay mỏi trước chân
Dumbbell Squat|7|8.5|5.5|1|depth|Tay mỏi trước chân
Dumbbell Sumo Squat|7.5|8.5|5|1||Khó tăng tạ
Cable Pull-Through|7.5|7|7|1||Dễ học động tác gập hông
Reverse Hyperextension|8.5|5|8|2|pullth rhyper rhyper2|Mông làm nhiều ở hai nghiên cứu, một nghiên cứu khác thấy ngược lại
Rack Pull|7.5|4|7|1||Hành trình ngắn, mông không căng nhiều
Kettlebell Swing|7|6|5|2|swing|Nhanh và nhẹ, hợp tập sức bật và sức bền
Glute Ham Raise|6.5|5|5|1||Đùi sau làm chính
Bodyweight Squat|6|8|3|1||Hợp mới tập hoặc khởi động
Single-Leg Glute Bridge|7.5|3|4.5|1||Hợp tập ở nhà
Glute Kickback|6.5|4|4|1||Không tạ, hợp khởi động
Monster Walk|5|4|4|1||Vào mông bên, hợp khởi động
Jump Squat|5.5|5|3.5|1||Tập sức bật
Box Jump|4.5|3|3|1||Tập sức bật`],
  calves: ['Bắp chân', 'Gối phải thẳng. Hạ gót thật sâu, nửa dưới của động tác quan trọng nhất.', `
Calf Raise|10|9|8.5|3|calf|Bắp chân to gấp hơn hai lần nhón ngồi
Leg Press Calf Raise|9.5|9|9|3|calfpart|Gối thẳng, dễ tăng tạ
Smith Machine Calf Raise|9|9|8.5|1|calf|Giống nhón đứng
Seated Calf Raise|5|5|9|3|calf|Chỉ vào cơ dép, hai đầu cơ sinh đôi gần như không to`],
  abs: ['Bụng', 'Tập bụng có tăng tạ như cơ khác. Muốn thấy rõ múi thì mỡ phải giảm.', `
Cable Crunch|8.5|7|9.5|1||Tăng tạ được từng nấc
Ab Wheel|9.5|9|6|2|absx crunch|Thuộc nhóm dùng bụng nhiều nhất
Ab Crunch Machine|8|7|9.5|1||Vững, tăng tạ dễ
Hanging Leg Raise|9|6|6|2|absx|Treo người co gối thuộc nhóm cao nhất
Decline Crunch|8|6|7|1||Ôm thêm tạ được
Reverse Crunch|8.5|5|5|2|absx|Đo trên ghế dốc 30°, nằm phẳng thì nhẹ hơn
Sit-up|7|5|5|1|absx|Dùng cả cơ gập hông
Crunch|7.5|4|5|2|crunch|Bụng làm mạnh hơn nhiều người nghĩ, nhưng khó tăng tạ
Plank|6|4|4|1||Giữ yên, hợp giữ thân người hơn là làm to cơ
Lying Leg Raise|7.5|5|5|1|absx|Dùng cả cơ gập hông, giữ lưng dưới sát sàn
V-Up|7.5|5|4.5|1||Khó giữ nhịp, không thêm tạ được
Bench Knee Tuck|7|5|4.5|1||Dễ hơn nâng chân thẳng
Bicycle Crunch|7|5|4|1||Không thêm tạ được
Pallof Press|5|4|7|1||Tập giữ thân người
Dead Bug|5|5|4|1||Tập giữ lưng, tốt cho người đau lưng dưới
Flutter Kicks|5.5|4|3.5|1||Cơ gập hông mỏi trước bụng
Mountain Climber|5|4|3.5|1||Mệt tim phổi trước khi mỏi bụng`],
  obliques: ['Bụng chéo', 'Phần lớn đã được tập khi lăn bánh xe hay treo người co gối.', `
Cable Woodchopper|8|8|8.5|1||Xoay người có tạ, tăng từng nấc
Ab Wheel|9|7|6|2|absx|Bụng chéo ngoài hoạt động mạnh nhất nhóm
Cable Lift|7.5|7|8|1||Như trên, kéo từ dưới lên
Dumbbell Side Bend|7.5|7|7.5|1||Nghiêng người có tạ
Hanging Leg Raise|8.5|6|6|2|absx|Vừa bụng vừa bụng chéo
Pallof Press|6|4|7|1||Tập giữ thân người
Russian Twist|7|5|6|1||Dễ làm nhanh, mất tác dụng
Bicycle Crunch|7|5|4|1||Không thêm tạ được
Side Plank|7.5|4|4|2|side|Bụng chéo ngoài làm khá mạnh, nhưng giữ yên và khó thêm nặng
Heel Touch|5|3|3|1||Quá nhẹ
Oblique Crunch|7|5|4|1||Hành trình ngắn, khó tăng tạ`],
  traps: ['Cầu vai', 'Bài kéo ngang đã lo phần giữa và dưới, nhún vai lo phần trên.', `
Shrug|9.5|7|9|2|shrug|Dùng cầu vai trên nhiều nhất trong 10 bài
Farmer's Walk|7|6|7|1||Giữ lâu, thêm cẳng tay
Rack Pull|7.5|5|7|1||Rất nặng, mệt lưng dưới
Upright Row|7.5|5|7|2|upright|Nắm rộng thì cầu vai làm nhiều hơn. Dễ cấn vai nếu kéo quá cao
Scapular Pull-up|5.5|6|4|1||Vào cầu vai dưới, hợp khởi động`],
  adductors: ['Cơ khép', 'Đạp chân và squat sâu đã làm to cơ khép. Có máy khép đùi thì thêm vào.', `
Hip Adduction|9.5|9|9.5|1||Đúng việc của cơ, vững, tăng tạ dễ
Leg Press|8.5|8|9.5|3|legpress|Cơ khép lớn to 6,2% sau 12 tuần
Squat|9|9|6.5|3|depth thrust|Xuống sâu làm cơ khép to gấp đôi nửa squat
Sumo Deadlift|7.5|7|7|1||Chân mở rộng
Dumbbell Sumo Squat|7.5|8|5|1||Khó tăng tạ`],
  forearms: ['Cẳng tay', 'Nhóm này rất ít nghiên cứu, điểm chủ yếu là suy luận.', `
Wrist Curl|9|8|8|1||Mặt trong cẳng tay
Reverse Wrist Curl|8.5|8|7|1||Mặt ngoài cẳng tay
Hammer Curl|7.5|6|8|2|hand|Cơ cánh tay quay làm không hơn cuốn ngửa tay, trái với lời đồn
Reverse Curl|7.5|6|8|2|hand|Cơ cánh tay quay không hơn cuốn ngửa tay, nhưng mặt ngoài cẳng tay phải giữ cổ tay
Cable Hammer Curl|7.5|6|8|1|hand|Như tạ đơn, căng đều
Farmer's Walk|7.5|5|7|1||Sức nắm
Zottman Curl|8|6|6|1||Hạ tay úp nên cẳng tay nặng hơn cuốn thường
Cross-Body Hammer Curl|7.5|6|7.5|1|hand|Cơ cánh tay quay, thêm tay trước`],
  lowerBack: ['Lưng dưới', 'Điểm chủ yếu là suy luận. Deadlift và Romanian đã lo phần lớn.', `
Back Extension|9|7|7.5|2|rhyper rhyper2|Vào thẳng lưng dưới, dễ chỉnh sức
Reverse Hyperextension|8.5|7|8|2|rhyper rhyper2|Lưng dưới làm mạnh hơn ưỡn lưng trong một nghiên cứu, và cũng chịu lực nhiều hơn
Deadlift|8.5|7|7|2|hex|Lưng phải giữ dưới tạ rất nặng
Trap Bar Deadlift|7.5|6|7.5|2|hex|Nhẹ lưng hơn deadlift
Good Morning|8.5|8|5|1||Khó kỹ thuật, tập nhẹ thôi
Rack Pull|8|5|7.5|1||Rất nặng, lưng gập ít hơn deadlift`],
  cardio: ['Cardio', 'Điểm calo tính từ số đo của Compendium 2024. Hai phần kia là suy luận. Bài bạn chịu tập đều vẫn hơn.', `
Treadmill Walk|8|9|9.5|4|met|Dốc 11–20% đốt gấp 8,8 lần lúc ngồi yên, dốc 6–10% thì 7 lần
Stair Climber|8.5|7.5|8.5|4|met|Đốt gấp 9,3 lần lúc ngồi yên, đùi mỏi nhiều
Treadmill Run|9.5|5|7.5|4|met mix mix2|Chạy gần 11 km/giờ đốt gấp 10,5 lần lúc ngồi yên, nặng khớp hơn đi bộ
Elliptical|6.5|9.5|9|4|met|Đốt gấp 5 lần lúc ngồi yên khi tập vừa, 9 lần khi tập mạnh
Stationary Bike|6|9|9.5|4|met mix|Đốt gấp 6,8 lần lúc ngồi yên, rất nhẹ khớp
Recumbent Bike|5.5|10|9.5|4|recum|Sức và oxy tối đa thấp hơn đạp xe thẳng lưng, bù lại lưng được tựa
Rowing Machine|6.5|8.5|8|4|met|Đốt gấp 7,3 lần lúc ngồi yên, lưng và tay cũng mỏi
Jump Rope|10|4|5|4|met|Đốt gấp 11 lần lúc ngồi yên, khó giữ lâu, nặng bắp chân
Jumping Jack|7|5|4.5|4|met|Đo chung nhóm tập tay không gắng sức: gấp 7,5 lần lúc ngồi yên
Burpee|7|4|3.5|4|met|Đo chung nhóm tập tay không gắng sức: gấp 7,5 lần lúc ngồi yên. Tập ngắt quãng thật mạnh thì tới 11 lần, mệt rất nhanh`],
}).map(([m, [name, tip, rows]]) => {
  const l = rows.trim().split('\n').map(r => { const [n, k, s, t, proof, refs, why] = r.split('|'); return { n, k: +k, l: +s, t: +t, proof: +proof, refs: refs ? refs.split(' ') : [], why, score: Math.round((k * 5 + s * 2 + t * 3)) / 10 }; }).sort((a, b) => b.score - a.score || b.proof - a.proof);
  l.forEach((x, i) => { x.no = i && l[i - 1].score === x.score ? l[i - 1].no : i + 1; }); // equal scores share a place
  return [m, { name, tip, l }];
}));
const rankOf = n => Object.entries(RANKS).flatMap(([m, g]) => g.l.filter(x => x.n === n).map(x => ({ m, ...x }))).sort((a, b) => b.score - a.score); // the muscle it is best for comes first
const rankIn = (n, m) => RANKS[m]?.l.find(x => x.n === n);
const rkTop = new Map(); // exercise > its best place, worked out once
const rankTop = n => { if (!rkTop.has(n)) rkTop.set(n, rankOf(n)[0] || null); return rkTop.get(n); };
const eqOk = n => { const eq = me().equip && AI_EQ[me().equip]?.[1]; return !noEx().includes(n) && (!eq || eq.includes(EX_LOAD[n]) && !NEEDS_GEAR.has(n)); }; // possible with the equipment in the profile
const rkLead = (x, m) => RANKS[m].l[0].score - x.score < .45; // within half a point of the first: the studies cannot tell them apart
const rkPlace = (x, m) => `Hạng ${x.no} trong ${RANKS[m].l.length} bài${x.no > 1 && rkLead(x, m) ? ', ngang bài đầu' : ''}`;
const scTxt = v => v.toFixed(1).replace('.', ',');
let rankM = 'chest', rankAll = false;
const rkBars = m => m === 'cardio' ? ['Tốn calo', 'Giữ được lâu, vững', 'Nhẹ khớp'] : ['Vào đúng cơ', 'Dễ tăng tạ, vững', 'Nặng lúc cơ dài'];
const rankEvery = () => DEFAULT_EX.map(n => rankOf(n)[0]).filter(Boolean).sort((a, b) => b.score - a.score || b.proof - a.proof); // each exercise once, with the muscle it is best for

/* ---------- what fits the session being put together ----------
   The best exercise for each muscle this session trains and that has the fewest sets against its weekly target.
   An empty session goes by the big muscles that are ready again. */
function pickHints(list, week) {
  const has = new Set(list.map(e => e.name)), groups = new Set(list.filter(e => !isCardio(e.name)).map(e => getEx(e.name)?.g).filter(Boolean)), rec = recovery(), done = week ? weekSets(weekStart()) : null;
  const can = n => !has.has(n) && !painHit(n) && eqOk(n);
  const ms = groups.size ? [...new Set(EX_DB.filter(e => groups.has(e[1])).map(e => e[2][0]))].filter(m => RANKS[m] && SET_TARGET[m]) : MAJOR.filter(m => RANKS[m] && rec[m].pct >= 80);
  const n = m => (done?.[m].n || 0) + list.reduce((a, e) => { const x = getEx(e.name), k = Array.isArray(e.sets) ? e.sets.length : +e.sets || 0; return a + (!x || isCardio(e.name) ? 0 : x.p.includes(m) ? k : x.s?.includes(m) ? k / 2 : 0); }, 0);
  const out = [];
  for (const [m, v] of ms.map(m => [m, n(m) / SET_TARGET[m][0]]).filter(x => x[1] < 1).sort((a, b) => a[1] - b[1])) {
    const x = RANKS[m].l.find(x => can(x.n) && getEx(x.n).p.includes(m) && !out.some(o => o.n === x.n)); if (x) out.push({ m, ...x });
    if (out.length === 3) break;
  }
  return out;
}

/* ---------- better exercises for the user's own routine ----------
   Only when the other one is at least a full point ahead and the lead rests on a study, not on reasoning. */
// worse exercise > better one, trained side by side in the same study
const HEAD2HEAD = { 'Rope Pushdown': 'Cable Overhead Tricep Extension', 'Tricep Pushdown': 'Cable Overhead Tricep Extension', 'V-Bar Pushdown': 'Cable Overhead Tricep Extension', 'Leg Curl': 'Seated Leg Curl', 'Seated Calf Raise': 'Calf Raise' };
// the sample plans take the winner of each pair too
for (const l of new Set([ROUTINE_TPL, ...Object.values(EXTRA_TPLS).map(x => x.list)])) for (const d of l) for (const e of d.ex) { const to = HEAD2HEAD[e[0]]; if (to && !d.ex.some(x => x[0] === to)) e[0] = to; }
// done for the joints, for control or for power, not for size: never offered a swap
const KEEP = new Set(['Cable External Rotation', 'Scapular Pull-up', 'Band Pull-Apart', 'Face Pull', 'Dead Bug', 'Pallof Press', 'Plank', 'Side Plank', 'Monster Walk', 'Box Jump', 'Jump Squat', 'Push Press', 'Kettlebell Swing']);
function rankPlan() {
  const out = [], used = new Set(), going = new Set(liftTrends().filter(x => x.k === 'up').map(x => x.n));
  for (const r of S.routines) {
    const names = new Set(r.exercises.map(e => e.name));
    for (const e of r.exercises) {
      const own = rankOf(e.name)[0]; if (!own || own.m === 'cardio' || KEEP.has(e.name)) continue;
      const b = RANKS[own.m].l.find(x => x.proof > 1 && x.score >= own.score + 1 && !names.has(x.n) && !painHit(x.n) && eqOk(x.n)); if (!b) continue;
      const vs = HEAD2HEAD[e.name] === b.n; if (!vs && (used.has(b.n) || going.has(e.name))) continue; used.add(b.n); // a lead on points alone is offered once, so the week keeps its variety, and never against a lift that is going up
      names.add(b.n); out.push({ r, from: e.name, to: b.n, m: own.m, a: own.score, b, vs });
    }
  }
  return out.sort((x, y) => y.vs - x.vs);
}

const rkOpen = () => $('#rkPlan') && !$('#sheet').hidden;
/* ---------- the user's own results ----------
   Strength change in percent per 4 weeks: a straight line through the sessions of the last 8 weeks (light ones left out).
   Needs 4 sessions over 2 weeks. Strength is not size, and a new exercise rises fast at first, so it stands next to the score and never changes it. */
function ownRates(l = liftTrends()) {
  return l.filter(x => ['up', 'flat', 'down'].includes(x.k) && x.p[x.p.length - 1].t - x.p[0].t >= 14 * 864e5).map(x => {
    const n = x.p.length, mt = x.p.reduce((a, p) => a + p.t, 0) / n, mv = x.p.reduce((a, p) => a + p.v, 0) / n;
    const b = x.p.reduce((a, p) => a + (p.t - mt) * (p.v - mv), 0) / x.p.reduce((a, p) => a + (p.t - mt) ** 2, 0);
    return { n: x.n, x, rate: b * 28 * 864e5 / mv * 100 };
  }).sort((a, b) => b.rate - a.rate);
}
const rateTxt = v => Math.abs(v) < .05 ? '0%' : `${v > 0 ? '+' : '−'}${fmtNum(Math.abs(Math.round(v * 10) / 10))}%`;
function ownHtml(n) {
  const l = ownRates(), o = l.find(x => x.n === n); if (!o) return '';
  const s = l.map(x => x.rate), mid = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2, d = o.rate - mid;
  return `<h4 class="sw-h">Với riêng bạn</h4><button class="td-r ${o.x.k}" data-act="exProg" data-n="${esc(n)}"><span>${TREND[o.x.k]}</span>${tileLine(o.x.p.map(p => p.v), o.x.p.map(p => p.t))}<b>${rateTxt(o.rate)}<small>mỗi 4 tuần</small></b></button>
    <p class="rk-tip">${l.length < 3 ? 'Tập đều thêm vài bài nữa thì app so được bài nào hợp bạn hơn.' : d >= 1 ? 'Lên nhanh hơn các bài khác của bạn, nên giữ.' : d <= -1 ? 'Lên chậm hơn các bài khác của bạn.' : 'Lên ngang các bài khác của bạn.'}</p>`;
}

/* ---------- one tap for a lift that stands still ----------
   too few sets: a set more; tired: a light week; enough sets and still nothing: another exercise for the same muscle */
function liftSwapTo(name) {
  const m = rankTop(name)?.m; if (!m || m === 'cardio' || KEEP.has(name)) return null;
  const mine = new Set(S.routines.filter(r => r.exercises.some(e => e.name === name)).flatMap(r => r.exercises.map(e => e.name))), bad = new Set(liftTrends().filter(x => x.k === 'flat' || x.k === 'down').map(x => x.n));
  const own = rankIn(name, m).score; return RANKS[m].l.find(x => x.n !== name && x.score >= own - 1 && !mine.has(x.n) && !bad.has(x.n) && !painHit(x.n) && eqOk(x.n))?.n || null;
}
function liftFixes(x, low) {
  const out = [], rs = S.routines.filter(r => r.exercises.some(e => e.name === x.n)), r = rs.find(r => +r.exercises.find(e => e.name === x.n).sets < 5), l = liftTrends(), stuck = l.filter(y => y.k === 'flat' || y.k === 'down').length, all = l.filter(y => y.k in TREND).length;
  if (low && r) out.push(['set', `Thêm 1 hiệp ở buổi ${plainName(r.name)}`, 'Thêm']);
  if (!cycleNow() && !deloadOn() && stuck >= 3 && stuck * 2 >= all) out.push(['light', `${stuck} bài cùng không lên, nên tập nhẹ một tuần`, 'Bắt đầu']);
  const to = !low && x.k === 'flat' && x.stay >= 6 && rs.length && liftSwapTo(x.n); if (to) out.push(['swap', `Đổi sang ${exTitle(to)}, ${scTxt(rankTop(to).score)} điểm`, 'Đổi']);
  return out;
}
function liftFix(k, name) {
  const was = JSON.stringify(S.routines.map(r => [r.id, r.exercises])), del = S.deload; let msg = '';
  if (k === 'set') { const r = S.routines.find(r => r.exercises.some(e => e.name === name && +e.sets < 5)); if (!r) return; const e = r.exercises.find(e => e.name === name); e.sets = +e.sets + 1; msg = `${plainName(r.name)}: ${e.sets} hiệp ${exTitle(name)}`; }
  else if (k === 'swap') { const to = liftSwapTo(name); if (!to) return; for (const r of S.routines) for (const e of r.exercises) if (e.name === name) e.name = to; msg = `Lịch đã đổi sang ${exTitle(to)}`; }
  else { S.deload = { from: Date.now(), until: Date.now() + 7 * 864e5 }; msg = 'Bắt đầu tuần giảm tải 7 ngày'; }
  save(); render(); toast(msg, 7000, () => { if (k === 'light') { if (del) S.deload = del; else delete S.deload; } else for (const [id, ex] of JSON.parse(was)) { const r = S.routines.find(r => r.id === id); if (r) r.exercises = ex; } save(); render(); });
}
function rankSwap(rid, from, to) {
  const r = S.routines.find(x => x.id === rid), i = r ? r.exercises.findIndex(e => e.name === from) : -1; if (i < 0) return;
  const was = r.exercises[i], now = r.exercises[i] = { ...was, name: to }; save(); render(); if (rkOpen()) openRankPlan();
  toast(`${plainName(r.name)}: ${exTitle(to)}`, 6000, () => { const k = r.exercises.indexOf(now); if (k >= 0) r.exercises[k] = was; save(); render(); if (rkOpen()) openRankPlan(); });
}
function rankSwapAll() {
  const l = rankPlan(), was = JSON.stringify(S.routines.map(r => [r.id, r.exercises])); if (!l.length) return;
  for (const x of l) { const e = x.r.exercises.find(e => e.name === x.from); if (e) e.name = x.to; }
  save(); render(); openRankPlan();
  toast(`Đã đổi ${l.length} bài`, 8000, () => { for (const [id, ex] of JSON.parse(was)) { const r = S.routines.find(r => r.id === id); if (r) r.exercises = ex; } save(); render(); if (rkOpen()) openRankPlan(); });
}
function openRankPlan() {
  const l = rankPlan(), at = $('#rkPlan') ? $('#sheetPanel').scrollTop : 0;
  openSheet(`<div class="sheet-h"><h3>Bài nên đổi</h3><button class="link" data-act="rank">Xếp hạng</button></div><div id="rkPlan"></div>
    ${l.length ? `<p class="rk-tip">Số hiệp, số rep và giờ nghỉ giữ nguyên. Bỏ qua bài nào phòng bạn không có máy.</p>${l.length > 1 ? `<button class="btn primary big" data-act="rankSwapAll">Đổi cả ${l.length} bài</button>` : ''}${l.map(x => `<div class="rk-p"><small>${esc(plainName(x.r.name))}, ${RANKS[x.m].name.toLowerCase()}</small>
      <div class="rk-pr"><span class="grow">${esc(exTitle(x.from))}</span><em>${scTxt(x.a)}</em></div><button class="rk-pr on" data-act="rankEx" data-m="${x.m}" data-n="${esc(x.to)}"><span class="grow">${esc(exTitle(x.to))}</span><em>${scTxt(x.b.score)}</em>${ic('chev')}</button>
      <p>${esc(x.b.why)}. ${x.vs ? 'Hai động tác được so thẳng trong cùng nghiên cứu.' : 'Hơn về điểm, chưa có nghiên cứu nào ở đây so thẳng hai bài này.'}</p><button class="btn" data-act="rankSwap" data-r="${x.r.id}" data-from="${esc(x.from)}" data-to="${esc(x.to)}">Đổi trong lịch</button></div>`).join('')}`
      : `<div class="empty">${niu('happy', 'n-e')}${S.routines.length ? 'Lịch đang dùng bài tốt rồi' : 'Bạn chưa có lịch tập'}</div>`}
    ${schedSeq().length ? `<button class="rk-b" data-act="planOpen"><span class="grow">Soát số hiệp từng cơ</span>${ic('chev')}</button>` : ''}`);
  $('#sheetPanel').scrollTop = at; // stays in place after a change
}
function openRank(m, keep) {
  const mine = ownRates(), rates = Object.fromEntries(mine.map(o => [o.n, o.rate]));
  if (RANKS[m] || m === 'all' || m === 'me') { rankM = m; if (!keep) rankAll = false; }
  if (rankM === 'me' && !mine.length) rankM = 'chest';
  const own = rankM === 'me', all = rankM === 'all' || own, cut = all ? 30 : 6, g = own ? { tip: 'Sức của bạn thay đổi mỗi 4 tuần, tính trong 8 tuần qua. Bài mới tập thường lên nhanh lúc đầu.', l: mine.map(o => rankTop(o.n) || { n: o.n }) } : all ? { tip: 'Mỗi bài tính theo cơ nó tập tốt nhất. Điểm khác nhóm cơ chỉ để tham khảo.', l: rankEvery() } : RANKS[rankM], plan = new Set(S.routines.flatMap(r => r.exercises.map(e => e.name))), l = rankAll ? g.l : g.l.slice(0, cut), better = rankPlan().length;
  openSheet(`<div class="sheet-h"><h3>Xếp hạng bài tập</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${better ? `<button class="rk-b" data-act="rankPlan"><span class="grow">${better} bài trong lịch nên đổi</span>${ic('chev')}</button>` : ''}
    <div class="chips" id="rkChips"><button class="chip ${rankM === 'all' ? 'on' : ''}" data-act="rankM" data-m="all">Tất cả</button>${mine.length ? `<button class="chip ${own ? 'on' : ''}" data-act="rankM" data-m="me">Của bạn</button>` : ''}${Object.entries(RANKS).map(([k, x]) => `<button class="chip ${k === rankM ? 'on' : ''}" data-act="rankM" data-m="${k}">${x.name}</button>`).join('')}</div>
    <p class="rk-tip">${esc(g.tip)}${all ? '' : ' Chênh dưới 0,5 điểm coi như ngang nhau.'}</p>
    ${l.map(x => `<button class="rk-r${!own && x.no === 1 ? ' top' : ''}" data-act="${x.m || !own ? 'rankEx' : 'exProg'}" data-m="${x.m || rankM}" data-n="${esc(x.n)}">${all ? '' : `<i>${x.no}</i>`}${exThumb(x.n)}<span class="grow">${esc(exTitle(x.n))}<small>${own ? x.m ? `${RANKS[x.m].name}, ${scTxt(x.score)} điểm` : 'Bài tự tạo' : all ? `${RANKS[x.m].name}, hạng ${x.no}` : painHit(x.n)?.level === 'p' ? 'Đang tránh vì đau' : x.n in rates ? `Bạn: ${rateTxt(rates[x.n])} mỗi 4 tuần` : plan.has(x.n) ? 'Trong lịch, ' + PROOF[x.proof][0].toLowerCase() : PROOF[x.proof][0]}</small></span><b>${own ? rateTxt(rates[x.n]) : scTxt(x.score)}</b></button>`).join('')}
    ${g.l.length > cut && !rankAll ? `<button class="text-btn" data-act="rankAll">Xem cả ${g.l.length} bài</button>` : ''}
    <button class="text-btn" data-act="rankHow">Điểm được chấm thế nào</button>`);
  const c = $('#rkChips .on'); if (c) c.parentElement.scrollLeft = c.offsetLeft - 60;
}
const studyRow = id => { const [n, t, pm] = STUDY[id]; return `<a class="rk-s" href="https://pubmed.ncbi.nlm.nih.gov/${pm}/" target="_blank" rel="noopener"><span class="grow"><b>${esc(n)}</b>${esc(t)}</span>${ic('chev')}</a>`; };
function openRankEx(m, n) {
  const x = rankIn(n, m); if (!x) return;
  const inPlan = S.routines.filter(r => r.exercises.some(e => e.name === n)).map(r => plainName(r.name)), bar = (l, v) => `<div class="rk-m"><span>${l}</span><i><u style="width:${v * 10}%"></u></i><b>${fmtNum(v)}</b></div>`;
  openSheet(`<div class="sheet-h"><h3>${esc(exTitle(n))}</h3><button class="link" data-act="rankM" data-m="${m}">Xếp hạng</button></div>
    <div class="rk-top"><b>${scTxt(x.score)}</b><span>${rkPlace(x, m)}<br>${RANKS[m].name}</span></div>
    <p class="rk-why">${esc(x.why)}</p>
    ${rkBars(m).map((l, i) => bar(l, [x.k, x.t, x.l][i])).join('')}
    ${ownHtml(n)}
    <h4 class="sw-h">${PROOF[x.proof][0]}</h4><p class="rk-tip">${PROOF[x.proof][1]}</p>
    ${[...x.refs, ...(m === 'cardio' ? ['hiit'] : [])].map(studyRow).join('')}
    ${inPlan.length ? `<p class="rk-tip">Đang có trong lịch: ${esc([...new Set(inPlan)].join(', '))}</p>` : ''}
    <button class="btn big mt" data-act="showEx" data-name="${esc(n)}">Xem cách tập</button>`);
}
function openRankHow() {
  const n = Object.values(RANKS).reduce((a, g) => a + g.l.length, 0), c = p => Object.values(RANKS).reduce((a, g) => a + g.l.filter(x => x.proof === p).length, 0);
  openSheet(`<div class="sheet-h"><h3>Cách chấm điểm</h3><button class="link" data-act="rank">Xếp hạng</button></div>
    <p class="rk-why">Các bài báo không cho điểm. App tự chấm từ kết quả của họ, theo ba phần:</p>
    <div class="wr-l"><span class="grow">Vào đúng cơ</span><b>50%</b></div><div class="wr-l"><span class="grow">Dễ tăng tạ, vững</span><b>30%</b></div><div class="wr-l"><span class="grow">Nặng lúc cơ dài</span><b>20%</b></div>
    <p class="rk-tip">Cardio có thước riêng: tốn calo 50%, giữ được lâu 30%, nhẹ khớp 20%.</p>
    <p class="rk-tip">Trong ${n} lượt chấm có ${c(3)} lượt dựa vào đo cơ to lên, ${c(2)} lượt dựa vào điện cơ, ${c(4)} lượt dựa vào đo năng lượng, ${c(1)} lượt là suy luận. Phần lớn nghiên cứu nhỏ và làm với người mới tập, nên chênh dưới 0,5 điểm coi như ngang nhau.</p>
    <p class="rk-tip">Bài tốt nhất vẫn là bài bạn tập đều, đúng kỹ thuật và không đau.</p>
    <details class="fold rk-all"><summary>${Object.keys(STUDY).length} nghiên cứu đã dùng</summary>${Object.keys(STUDY).map(studyRow).join('')}</details>`);
}
// the line on an exercise's own sheet
function rankLine(n) {
  const x = rankOf(n)[0]; if (!x) return '';
  return `<button class="rk-b" data-act="rankEx" data-m="${x.m}" data-n="${esc(n)}"><span class="grow">Điểm app chấm<small>${RANKS[x.m].name}, ${rkPlace(x, x.m).toLowerCase()}. ${PROOF[x.proof][0]}</small></span><b>${scTxt(x.score)}</b>${ic('chev')}</button>`;
}

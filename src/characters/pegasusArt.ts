import type { Ctx } from '../draw';

const coat='#9edbfa', far='#88c4ed', edge='#609ed0', hair='#1c96cc';
const red='#ef404a', orange='#fc712d', yellow='#fff6ab', green='#63bb4b', blue='#1997ce', purple='#682d85';
// A flexion wave travels from the poll through the shoulders and hips.
// Move the actual Bézier controls so the silhouettes stay clean at any zoom.
export function bodyWave(x:number,phase:number){
  return 22*Math.sin(phase+(Math.max(918,Math.min(x,1460))-1190)*.0065-.4);
}
let flex:number|undefined;
const paths=new Map<string,Path2D>();

// Open paths leave a joint uninked where it merges into the next cel.
function paint(c:Ctx,d:string,fill:string|null,w=0,line=edge) {
  let p=flex===undefined?paths.get(d):undefined;
  if(flex!==undefined){
    const phase=flex;
    p=new Path2D(d.replace(/(-?[\d.]+) +(-?[\d.]+)/g,(_,x,y)=>x+' '+(+y+bodyWave(+x,phase))));
  }
  if(!p){p=new Path2D(d);paths.set(d,p);}
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(w){c.lineWidth=w;c.strokeStyle=line;c.stroke(p);}
}

function pivot(c:Ctx,x:number,y:number,angle:number,sx=1,sy=1) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);c.translate(-x,-y);
}

// Side pose uses the 5x tracing grid of the 413 x 176 flight reference.
// The wrist and shoulder follow different arcs. At phase zero both are on model.
export function flightWing(c:Ctx,phase:number) {
  const down=.5-.5*Math.cos(phase), flex=Math.sin(phase);
  pivot(c,1174,530,-.47*down,1-.08*down,1-.22*down);
  pivot(c,1100,435,-.132*down+.061*flex);
  paint(c,'M1044 328C1033 266 1027 188 1064 154C1086 133 1117 130 1115 169C1108 234 1111 305 1136 394L1154 465L1058 409Z',coat,10);
  paint(c,'M1115 349C1107 322 1103 277 1105 209Q1082 281 1088 310Z',far);
  paint(c,'M1112 432C1042 411 956 311 924 226C900 159 911 95 948 115C983 125 978 184 999 238Q1017 292 1076 353L1129 417Z',coat,10);
  paint(c,'M922 145Q905 274 1082 413L1097 414C1008 341 926 224 922 145Z',far);
  paint(c,'M1021 395C972 365 916 289 877 277C839 268 872 338 907 379C954 434 1034 472 1121 495L1111 436Z',coat,10);
  paint(c,'M870 290Q905 406 1077 467L1106 485C968 448 854 335 870 290Z',far);
  c.restore();
  paint(c,'M1155 555C1091 542 970 503 963 474C954 443 1013 452 1100 492L1152 498',coat,10);
  paint(c,'M1155 555C1134 554 1043 531 1056 509C1062 496 1098 497 1130 507C1083 490 980 421 1008 398C1018 387 1054 407 1088 428C1060 379 1041 304 1071 306C1095 301 1118 343 1135 393Q1169 496 1196 521',coat,10);
  paint(c,'M1199 535Q1183 520 1159 471L1182 499L1204 518Z',coat);
  paint(c,'M1141 551Q1089 540 1054 516Q1064 544 1141 551 M1136 511Q1048 466 1014 428Q1033 471 1136 511 M1100 442Q1073 373 1066 327Q1056 364 1100 442',far);
  c.restore();
}

function streamingTail(c:Ctx) {
  const outline='M925 491C835 446 784 395 622 431L669 443C569 458 442 505 335 481L383 504Q284 544 177 535Q285 581 393 551Q347 605 245 602Q350 652 510 607L441 635C628 609 818 528 924 538Z';
  paint(c,outline,blue);
  paint(c,'M635 431Q742 409 816 449C621 443 487 539 358 488C471 503 541 460 683 444Z',purple);
  paint(c,'M825 455C686 445 498 517 386 556L394 573L851 501L901 484Z',green);
  paint(c,'M903 487C790 439 534 577 389 555L366 578L404 592L870 518Z',yellow);
  paint(c,'M875 507C748 458 478 614 368 573Q330 602 253 603L419 618L864 535Z',orange);
  paint(c,'M275 611Q421 608 566 575L560 613L467 629L531 598Q399 649 275 611 M847 501L881 504L860 524Z',red);
  paint(c,outline,null,8,hair);
}

function flyingHead(c:Ctx) {
  paint(c,'M1376 349C1417 290 1567 237 1647 295C1699 332 1706 397 1696 471Q1697 480 1725 487C1742 503 1716 545 1698 542Q1677 543 1666 520Q1661 546 1679 560C1655 604 1550 589 1500 590Q1456 591 1436 607Q1404 593 1378 599',coat,9);
  paint(c,'M1664 519Q1673 541 1696 542L1680 561Q1661 550 1664 519Z','#fff',6);
  paint(c,'M1700 504Q1709 503 1713 495Q1716 510 1700 504Z',edge);
  const forelock='M1671 310Q1698 228 1614 198C1572 181 1493 176 1441 183L1488 206Q1437 224 1286 226L1364 260Q1297 274 1230 273Q1304 343 1417 374C1572 399 1595 249 1671 310Z';
  paint(c,forelock,yellow);
  paint(c,'M1671 310C1643 192 1508 210 1488 206Q1437 224 1286 226L1364 260Q1297 274 1230 273C1420 326 1576 207 1671 310Z',orange);
  paint(c,'M1671 310Q1698 228 1614 198C1572 181 1493 176 1441 183L1488 206C1587 191 1658 249 1671 310Z',red);
  paint(c,forelock,null,8,hair);
  paint(c,'M1489 206C1587 191 1658 249 1671 310',null,7,hair);
  paint(c,'M1393 407Q1306 419 1252 386C1241 364 1293 315 1348 304Q1418 287 1468 339Q1453 363 1426 375Q1457 381 1485 374',coat,9);
  paint(c,'M1413 381Q1449 368 1466 335L1469 342Q1458 365 1437 374L1464 376Z',edge);
  paint(c,'M1511 420C1507 479 1552 548 1610 529C1644 518 1647 470 1643 436Z','#fffefa');
  paint(c,'M1563 426Q1546 513 1605 530C1633 527 1648 483 1641 435Z','#970653');
  paint(c,'M1561 481Q1579 523 1618 510L1615 526Q1587 542 1561 481Z','#e4468b');
  paint(c,'M1571 427C1559 492 1609 514 1630 502Q1646 470 1641 434Z','#130b1d');
  paint(c,'M1577 430L1618 433C1615 472 1570 504 1577 430Z M1626 451C1637 449 1633 473 1624 473Q1614 471 1626 451Z','#fff');
  paint(c,'M1512 416L1487 402Q1488 415 1505 424Q1486 418 1474 427Q1487 435 1504 432Q1483 438 1478 448Q1498 448 1514 439L1515 424Q1582 434 1669 443Q1659 418 1642 404L1652 430Q1578 426 1512 416Z','#131423');
}

// The wake and the inked tail must swing about the same pivot.
export const sideTailAngle=(phase:number)=>.052*Math.sin(phase)-.021*(1-Math.cos(phase));
export const rearTailAngle=(phase:number)=>.078*Math.sin(phase*.5)-.047;

export function profile(c:Ctx,phase:number,bend=false) {
  if(bend)flex=phase;
  c.save();c.lineJoin=c.lineCap='round';
  const sway=Math.sin(phase), tuck=1-Math.cos(phase);
  pivot(c,918,495,sideTailAngle(phase));streamingTail(c);c.restore();
  pivot(c,890,530,.032*sway);
  paint(c,'M1007 562Q986 640 943 644Q867 640 821 598C752 639 675 655 621 646L586 580L840 533Z',far,9);c.restore();
  pivot(c,1410,575,.019*sway);
  paint(c,'M1376 552Q1570 507 1850 506C1897 504 1913 514 1900 560C1887 608 1863 623 1828 620L1412 611Z',far,9);c.restore();
  paint(c,'M869 538C906 476 965 441 1030 442Q1117 442 1243 434L1160 401L1296 399L1380 353L1457 529L1175 576Z',green,8,hair);
  paint(c,'M940 463Q1009 427 1243 434L1160 401L1301 392L1385 365L1383 455C1327 456 1284 497 1100 466Z',blue);
  paint(c,'M1181 407L1298 392L1379 405Q1293 441 1230 437L1250 431Z',purple);
  paint(c,'M834 549C907 474 975 425 1033 467Q1127 537 1261 517Q1344 498 1404 506Q1382 460 1384 397L1464 377L1450 584Q1344 642 1082 656Q951 669 849 589Z',coat,9);
  // The near hock remains almost flush with the far hoof, even mid-stroke.
  pivot(c,929,550,-.018*sway);
  paint(c,'M904 483L858 524Q846 481 817 484C736 495 663 518 578 535C547 541 548 574 550 632C551 675 576 677 616 656L820 565Q879 621 986 623',coat,9);c.restore();
  paint(c,'M913 585L981 535L998 539L1035 507L1052 537Q1002 581 966 596L975 576Z',red);
  paint(c,'M913 585L981 535L1007 529L1035 507L1042 530L977 580L978 567Z',yellow);
  paint(c,'M913 585L973 541L991 520L1008 536L984 555L982 546Z',blue);
  paint(c,'M979 530Q956 530 975 513L1009 499L1024 516Q1012 536 999 527Q987 541 979 530Z','#fff',3,hair);
  pivot(c,1390,510,.012*sway);flyingHead(c);c.restore();
  pivot(c,1360,608,-.064*sway+.021*tuck);
  paint(c,'M1379 577L1374 598C1470 591 1474 642 1404 706C1350 756 1268 804 1244 769C1221 732 1278 657 1320 654Q1268 637 1316 561',coat,9);
  paint(c,'M1298 645Q1338 664 1389 643Q1369 661 1314 658Z M1354 603Q1378 595 1380 572L1380 602Z',edge);
  c.restore();
  flightWing(c,phase);c.restore();
  flex=undefined;
}

// Distant figures read as a single paper shape. The muzzle, ear and leading
// hoof point along the route; pose changes are in silhouette, not facial detail.
export function scout(c:Ctx,phase:number,pose:number,color:string) {
  const glide=pose===1, reach=pose===2;
  const flap=(1-Math.cos(phase))*.5;
  c.save();
  pivot(c,-28,1,.11*Math.sin(phase-.52));
  paint(c,glide ? 'M-22 -2Q-41 -13 -64 2Q-48 1 -44 5L-52 8Q-33 11 -22 5Z'
    : 'M-20 -3Q-50 -12 -56 16Q-48 9 -44 10L-49 16Q-36 14 -23 4Z',color);c.restore();
  paint(c,'M-30 -2Q-25 -9 -10 -7L5 -7Q13 -9 17 -16L26 -8Q22 9 3 10L-21 7Q-32 9 -30 -2Z',color);
  paint(c,'M14 -9Q11 -19 20 -24L16 -33Q26 -31 29 -26Q42 -26 42 -14Q53 -10 44 -6Q36 -3 30 -5Q22 -4 19 3Z',color);
  paint(c,reach ? 'M-16 4Q-23 13 -30 12L-44 21Q-49 21 -48 15L-32 5L-22 0Z'
    : 'M-16 4L-40 15Q-49 13 -45 8L-26 0Z',color);
  paint(c,glide ? 'M-24 5L-49 7Q-54 5 -50 0L-24 -4Z M6 6Q22 5 33 9Q39 10 39 4L38 1L15 -3Z'
    : 'M-23 1L-42 2Q-46 -3 -42 -5L-22 -5Z M0 7Q9 15 19 11Q11 23 18 23Q26 22 27 10Q27 3 15 3Z',color);
  if(reach)paint(c,'M9 5L48 3Q52 0 48 -4L19 -3Z',color);
  pivot(c,0,0,glide ? -.94+.084*Math.sin(phase) : -.13-.76*flap,1,1-.21*flap);
  paint(c,'M2 2Q-1 -5 -6 -32C-10 -49 -17 -42 -16 -26C-28 -48 -36 -36 -24 -19C-44 -32 -41 -18 -27 -10Q-39 -5 -17 -2Z',color);
  c.restore();c.restore();
}

// The third image is seen from below. Keep the span, feather spacing and raised
// hoof of that projection; reverse the overlap of mane, legs and tail for the chase.
const contour='#407cb2';
function spreadWing(c:Ctx,phase:number,mirror:boolean) {
  c.save();
  if(mirror){c.translate(1402,4);c.scale(-1,1);}
  pivot(c,646,782,.21*Math.sin(phase),1-.065*Math.sin(phase)**2,1);
  c.transform(1,.073*Math.sin(phase),0,1,0,-646*.073*Math.sin(phase));
  const silhouette=`M652 734C551 782 503 656 345 635C254 621 184 621 107 593
    Q82 584 107 620C125 648 183 680 248 686C167 705 44 656 44 688
    C44 713 111 777 222 770C163 781 61 805 121 841Q186 878 303 833
    C245 872 153 928 217 937Q278 945 382 854C325 971 427 942 471 854
    C465 913 517 895 540 858Q552 888 583 857Q603 878 638 848L661 830Z`;
  paint(c,silhouette,far,10,contour);
  paint(c,'M101 597C268 652 400 608 534 719Q599 759 641 741L650 804C611 820 582 777 553 752Q446 644 304 670C227 669 131 647 101 597Z',coat);
  paint(c,'M54 686C167 703 213 714 316 681Q167 720 54 686 M110 819Q180 796 278 759Q122 797 110 819 M212 924C247 882 304 850 382 781Q301 866 212 924 M370 921Q365 884 419 801Q359 865 370 921',coat);
  paint(c,`M110 614C154 664 234 687 320 679Q287 692 241 689Q161 674 110 614Z
    M199 768Q276 766 374 715Q282 778 193 776Z M282 838Q337 817 382 779Q355 815 296 845Z
    M366 864Q391 841 421 800Q404 837 373 872Z M465 868L483 826Q479 843 474 866Z
    M535 862L554 833Q550 854 539 864Z M579 857L587 848L584 861Z`,contour);
  paint(c,'M641 800Q612 811 599 774Q574 787 530 741Q444 677 355 669C307 664 329 698 386 709C355 726 383 755 421 748C376 775 423 812 464 779C455 803 492 811 509 791C517 817 549 818 561 800Q584 824 614 804',far,6,contour);
  paint(c,'M557 760Q600 775 631 771L642 795Q615 805 599 770Q590 784 557 760Z',coat);
  c.restore();c.restore();
}

function fallingTail(c:Ctx) {
  const tip=`M676 890Q702 866 740 890C1031 1132 702 1415 856 1560Q875 1574 891 1549
    C886 1665 693 1616 657 1459Q626 1479 611 1456C697 1447 569 1156 688 1051Q709 993 676 890Z`;
  paint(c,tip,red);
  c.save();c.clip(paths.get(tip)!);
  paint(c,'M680 880C781 1116 551 1218 700 1558L850 1642C737 1474 881 1010 722 877Z',orange);
  paint(c,'M689 876C833 1129 510 1427 898 1667L923 1522L811 1490Q877 1151 749 878Z',yellow);
  paint(c,'M700 878C841 1095 553 1493 880 1567Q769 1430 907 1027L755 880Z',green);
  paint(c,'M713 875C910 1068 593 1348 865 1564Q792 1430 916 1061L749 870Z',blue);
  paint(c,'M726 880C977 1099 665 1359 832 1542L974 1095L744 874Z',purple);
  c.restore();paint(c,tip,null,8,hair);
}

export function chase(c:Ctx,phase:number) {
  c.save();c.lineCap=c.lineJoin='round';
  const sway=Math.sin(phase);
  spreadWing(c,phase,false);spreadWing(c,phase+.045,true);
  pivot(c,760,715,.075*sway);
  paint(c,'M805 563Q919 534 859 429L800 362L719 617L749 813Q867 775 805 563Z',far,9,contour);c.restore();
  pivot(c,626,699,-.054*sway);
  paint(c,'M631 720C546 665 388 367 411 294C426 245 467 204 494 218C541 239 535 527 653 655Q665 687 631 720Z',far,9,contour);
  paint(c,'M413 307C419 265 462 206 495 222Q512 231 520 297Q506 347 461 328Q430 368 413 307Z',coat);
  paint(c,'M413 314Q432 363 462 326Q500 352 517 300Q505 358 462 332Q427 368 413 314Z',contour);
  paint(c,'M501 230C540 293 534 498 628 633C527 526 536 323 501 230Z','#d3f3ff');c.restore();
  paint(c,'M621 501Q690 420 783 494C849 552 751 604 785 719Q815 790 777 848L789 918L633 901Q659 856 637 772Q621 718 661 653Q672 610 621 501Z',far,10,contour);
  // Neck and ears project past the hairline on either side.
  pivot(c,696,529,.046*sway);
  paint(c,'M601 477Q563 553 609 532C604 491 567 454 583 406L562 337Q607 333 649 361Q708 314 775 366Q805 329 839 327L822 398Q845 447 810 504C770 574 631 564 601 477Z',coat,9,contour);
  paint(c,'M590 465L573 480Q575 449 571 415L561 367Q580 372 626 338L640 316Q645 342 675 343C588 295 772 246 817 373Q845 461 868 441Q863 480 808 450L722 501L625 454Z',red,9,hair);
  paint(c,'M563 370C608 383 610 313 689 360Q591 353 599 432Q549 404 563 370Z',orange);
  paint(c,'M646 350Q691 301 760 322C821 346 825 446 863 449Q844 468 814 452Q788 363 646 350Z',orange);
  paint(c,'M640 317Q671 354 708 332Q800 297 831 436Q760 385 670 384Q641 378 640 317Z',yellow);
  paint(c,'M601 443C600 396 659 347 734 363Q803 379 817 468C766 548 850 669 802 694C807 670 781 656 765 657Q779 714 693 783Q688 722 664 692Q634 731 608 723Q610 693 627 675Q588 707 566 670C640 695 586 543 601 443Z',purple,9,hair);
  paint(c,'M606 477Q623 355 733 366Q797 415 805 471Q802 544 850 654Q773 632 757 571Q769 674 693 770Q695 677 639 635L650 673Q578 599 606 477Z',blue);
  paint(c,'M613 462Q616 390 719 367Q800 379 810 470Q798 574 841 634Q757 648 753 532Q730 587 703 637Q709 581 663 537Q632 583 637 617Q606 549 613 462Z',green);
  paint(c,'M626 433Q628 383 722 368C770 361 815 420 805 463Q771 427 727 460Q692 501 633 502Z',yellow);
  paint(c,'M629 426Q660 358 721 364Q794 373 805 439Q756 394 706 431Q665 461 629 461Z',orange);
  paint(c,'M606 428Q614 349 713 349Q776 348 798 400Q744 365 697 399Q646 434 606 428Z',red);
  c.restore();
  pivot(c,751,917,-.057*sway);
  paint(c,'M686 888C706 812 775 816 789 870Q875 1026 824 1072Q804 1091 762 1078Q795 1184 762 1259C728 1230 693 1177 689 1087Z',far,10,contour);
  paint(c,'M733 1059Q758 1082 802 1079Q779 1092 760 1082Z',contour);c.restore();
  // The nearer hind leg crosses the tail, as in the low-angle drawing.
  pivot(c,709,890,rearTailAngle(phase));fallingTail(c);c.restore();
  pivot(c,677,898,.053*sway+.065);
  paint(c,'M660 835Q598 875 570 979C538 1099 585 1121 637 1111C604 1266 609 1393 762 1441C798 1405 792 1310 768 1256C695 1193 705 1115 701 1018L696 943Q690 897 660 835Z',coat,10,contour);
  paint(c,'M642 1106C628 1244 597 1372 759 1435C793 1393 786 1311 764 1257Q691 1196 698 1030Q688 1054 642 1106Z',far);
  paint(c,'M607 1111Q632 1114 656 1107L634 1117Z',contour);c.restore();
  paint(c,'M640 809Q646 838 633 859Q673 886 682 916Q693 849 751 890L790 872Q777 860 780 803L705 785Z',coat);
  paint(c,'M635 868Q651 896 666 919M784 864Q775 884 765 892M683 909Q694 864 744 891',null,7,contour);
  c.restore();
}

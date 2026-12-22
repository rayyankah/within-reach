"""The places in the app that are prepared by the general pipeline (10 to 12).
box: lon/lat window. only: keep just these local areas. town: areas where no sites are placed."""
PLACES={
 "tam-nong":dict(name="Tam Nong",country="Vietnam",iso="VN",wp="VNM",box=(105.346,10.637,105.690,10.831),level="locality",only=[],sites=120,town=[]),
 "mayuge":dict(name="Mayuge",country="Uganda",iso="UG",wp="UGA",box=(33.273,0.130,33.721,0.475),level=None,only=["Malongo","Kityerera","Bukatube","Bukabooli","Busakira","Kigandalo"],sites=160,town=[]),
}
